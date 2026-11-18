// DIAO CHAN เตียวเสี้ยน (C050, class mage = AD, white feather fan; MyTeam Warlords 2026-10-31). Main art = design c050_diaochan #3 Moon Feather
// (assets/src/c050_diaochan/swap_main_dc3.py). User kit: "สกิล ฮีลหมู่เป็นพื้นที่บนพื้น มีดอกไม้เรืองแสงบานบนพื้นสวยๆ / อัลติ ฮีลทุกคนทั้ง map
// + บัฟ DEF กายภาพ และ DEF เวท +15% ดอกไม้เรืองแสงคลุมตัวทุกคน / ทำ 3 แบบ" (+ coordinator: the 3 ult looks are 3 DIFFERENT designs).
//   diaochan_basic  Petal Note        a small glowing blossom orb from the fan (HeroProjectile 'orb'), `dmg` magic
//   diaochan_skill  Blossom Grace     glowing flowers BLOOM on the ground in a circle (radius r) at the aim (<= reach) for `dur` s:
//                                     every ally inside heals healBase + perInt x INT at once (the Acolyte Mend formula, abilities_acolyte_job.js,
//                                     a little lower per ally because it is a group heal), then tickBase + tickPerInt x INT every `tick` s while
//                                     standing in the flowers. Where it lands (dcHealSpot): an ally picked with the ally reticle -> on that ally;
//                                     the aim point when a hurt ally is within r of it; otherwise (auto / bot / aimed at nothing hurt) the spot
//                                     that covers the most missing HP of hurt allies; nobody hurt -> the aim point.
//   diaochan_ult    Hundred-Flower    EVERY ally on the map (same team, alliesOf: heroes + summoned allies) heals healBase + perInt x INT and gets
//                   Blessing          takes `cut` (15 %) LESS damage, physical and magic, for `dur` s through Dong Tuna's straight damage-taken cut
//                                     in combat.js (_dtnDefUntil / _dtnDef: dmg / (1 + _dtnDef), so _dtnDef = cut / (1 - cut) gives exactly x0.85;
//                                     user 2026-10-31: a DEF x1.15 barely showed on heroes' small raw DEF). Glowing flowers bloom over every ally.
//   Trait Moonlit Grace                her heals restore +`lowBonus` (20 %) to allies below `below` (40 %) HP.
// Looks: stats.skill.style (DC_SKILL_LOOK a Sakura Pink / b Moon Lotus / c Golden Peony: colour themes of the ground bloom) and stats.ult.style
// (DC_ULT_LOOK, picked on its own: 3 DIFFERENT DESIGNS, same mechanics) a Sakura Storm (petals rain over the view, a wreath of blossoms circling
// each ally) / b Moon Lotus Throne (a big lotus opens under each ally, a crescent halo, light motes rising) / c Golden Peony Vines (gold vines
// climb each ally and peonies open on them inside a golden shield shell).
// Every glow has a SOLID coloured layer under it (source-over) so it reads on bright / snowy maps (Mary / Emma / Rurik rule).
import { spawnEffect } from './entity.js';
import { heal, targetsFor } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { alliesOf } from './abilities_v51.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
export const DC_SKILL_LOOK = {
  a: { name: 'Sakura Pink', c: '#ff8ac8', c2: '#fff0f8', c3: '#ffd27a', solid: '#8a2a5a', d: '#3a0a2a', cols: ['#ff9ad0', '#ffc0e0', '#ffffff', '#ffb0d8', '#ffd27a'] },
  b: { name: 'Moon Lotus', c: '#c89aff', c2: '#f4ecff', c3: '#ffe8a0', solid: '#4a2a8a', d: '#1a0a3a', cols: ['#d8b8ff', '#ffffff', '#b08aff', '#f0e0ff', '#ffe8a0'] },
  c: { name: 'Golden Peony', c: '#ffc84a', c2: '#fff6d8', c3: '#ff6a7a', solid: '#8a4a0a', d: '#3a1a05', cols: ['#ffd27a', '#ff8a6a', '#ffe8b0', '#ff5a7a', '#ffffff'] },
};
export const DC_ULT_LOOK = {
  a: { name: 'Sakura Storm', design: 'petals', c: '#ff8ac8', c2: '#fff0f8', c3: '#ffd27a', solid: '#8a2a5a', d: '#3a0a2a', cols: ['#ff9ad0', '#ffc0e0', '#ffffff', '#ffb0d8'] },
  b: { name: 'Moon Lotus Throne', design: 'lotus', c: '#c8a0ff', c2: '#f6f0ff', c3: '#ffe8a0', solid: '#3e2a8a', d: '#140a34', cols: ['#e0ccff', '#ffffff', '#b890ff', '#ffe8a0'] },
  c: { name: 'Golden Peony Vines', design: 'vines', c: '#ffc84a', c2: '#fff6d8', c3: '#ff5a7a', solid: '#7a3a08', d: '#301405', cols: ['#ff6a8a', '#ffd27a', '#ff9a6a', '#ffe8b0'] },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable && !(e.hp <= 0);
const teamOf = (a) => (a && a.team) || 'player';
const int = (p) => (p && p.cs && p.cs.int) || 0;
const skLook = (style) => DC_SKILL_LOOK[style] || DC_SKILL_LOOK.a;
const ulLook = (style) => DC_ULT_LOOK[style] || DC_ULT_LOOK.a;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
/** Allies of p (same team, alive, not out): heroes + summoned allies. */
export function dcAllies(world, p) { const t = teamOf(p); return [...new Set(alliesOf(world))].filter((a) => !gone(a) && teamOf(a) === t); }
/** Her heal on one ally (trait Moonlit Grace: +lowBonus below `below` HP). -> HP restored. */
export function dcHeal(world, p, a, amt) {
  const T = p.hero.trait;
  if (T && T.lowBonus && a.hp < a.maxHp * (T.below || 0.4)) amt *= 1 + T.lowBonus;
  return heal(world, a, Math.max(1, Math.round(amt)), p) || 0;
}
export const skillHeal = (p) => { const b = S(p).skill; return b.healBase + b.perInt * int(p); };
export const skillTick = (p) => { const b = S(p).skill; return b.tickBase + b.tickPerInt * int(p); };
export const ultHeal = (p) => { const b = S(p).ult; return b.healBase + b.perInt * int(p); };
function clampReach(p, x, y, reach) { let dx = x - p.x, dy = y - p.y; const d = Math.hypot(dx, dy) || 1; if (d > reach) { dx *= reach / d; dy *= reach / d; } return { x: p.x + dx, y: p.y + dy }; }
/** The ground spot (<= reach) covering the most missing HP of hurt allies (each hurt ally inside counts 0.25 + its missing HP share).
 *  -> { x, y, score, n } or null when nobody in reach is hurt. Used by the bot / auto aim and when the aim point covers nobody hurt. */
export function dcHealSpot(world, p, reach, r) {
  const L = dcAllies(world, p).filter((a) => a.hp < a.maxHp - 0.5 && Math.hypot(a.x - p.x, a.y - p.y) <= reach + r);
  let best = null;
  for (const c of L) {
    const s = clampReach(p, c.x, c.y, reach); let score = 0, n = 0, low = 1;
    for (const a of L) if (Math.hypot(a.x - s.x, a.y - s.y) <= r) { score += 0.25 + 1 - a.hp / a.maxHp; n++; low = Math.min(low, a.hp / a.maxHp); }
    if (!best || score > best.score) best = { x: s.x, y: s.y, score, n, low };
  }
  return best;
}
/** Where Blossom Grace lands for this aim (see the header). */
export function dcSkillSpot(world, p, aim) {
  const b = S(p).skill, L = dcAllies(world, p);
  if (aim && aim.ally && L.includes(aim.ally)) return clampReach(p, aim.ally.x, aim.ally.y, b.reach);
  if (aim && aim.x != null) {
    const s = clampReach(p, aim.x, aim.y, b.reach);
    if (L.some((a) => a.hp < a.maxHp - 0.5 && Math.hypot(a.x - s.x, a.y - s.y) <= b.r)) return s;
    const best = dcHealSpot(world, p, b.reach, b.r);
    return best || s;
  }
  return dcHealSpot(world, p, b.reach, b.r) || { x: p.x, y: p.y };
}

// ---------------------------------------------------------------------------------------------------- drawing helpers
/** A round 5-petal blossom (sakura / plum): solid under-layer, petals, a soft glow and a gold heart. bloom 0..1 opens it. */
function blossom(ctx, x, y, r, rot, col, heart, solid, a, bloom = 1, n = 5, sy = 1) {
  if (r < 1 || a <= 0.01 || bloom <= 0.01) return;
  const R = r * (0.35 + 0.65 * bloom);
  ctx.save(); ctx.translate(x, y); ctx.scale(1, sy); ctx.rotate(rot);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(solid, 0.9 * a);
  for (let i = 0; i < n; i++) { const q = i * TAU / n; ctx.beginPath(); ctx.ellipse(Math.cos(q) * R * 0.55, Math.sin(q) * R * 0.55, R * 0.62, R * 0.42, q, 0, TAU); ctx.fill(); }
  ctx.fillStyle = rgba(col, 0.95 * a);
  for (let i = 0; i < n; i++) { const q = i * TAU / n; ctx.beginPath(); ctx.ellipse(Math.cos(q) * R * 0.52, Math.sin(q) * R * 0.52, R * 0.5, R * 0.33, q, 0, TAU); ctx.fill(); }
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba(WHITE, 0.35 * a);
  for (let i = 0; i < n; i++) { const q = i * TAU / n; ctx.beginPath(); ctx.ellipse(Math.cos(q) * R * 0.45, Math.sin(q) * R * 0.45, R * 0.24, R * 0.14, q, 0, TAU); ctx.fill(); }
  glow(ctx, 0, 0, R * 1.6, col, 0.35 * a);
  ctx.fillStyle = rgba(heart, a); ctx.beginPath(); ctx.arc(0, 0, R * 0.2, 0, TAU); ctx.fill();
  ctx.restore();
}
/** A lotus seen from the side: rows of pointed petals fanning open. */
function lotus(ctx, x, y, w, col, col2, solid, a, open = 1) {
  if (w < 2 || a <= 0.01) return;
  ctx.save(); ctx.translate(x, y);
  const rows = [[7, 1.0, 0.55, solid], [7, 0.95, 0.5, col], [5, 0.75, 0.75, col2], [3, 0.5, 0.95, WHITE]];
  for (let ri = 0; ri < rows.length; ri++) {
    const [n, sw, sh, c] = rows[ri];
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) - 0.5 : 0, ang = u * Math.PI * (0.9 * open + 0.15), L = w * sh * (0.6 + 0.4 * open);
      ctx.save(); ctx.rotate(ang); ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = rgba(c, (ri === 0 ? 0.95 : 0.9) * a);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-w * 0.16 * sw, -L * 0.55, 0, -L); ctx.quadraticCurveTo(w * 0.16 * sw, -L * 0.55, 0, 0); ctx.fill();
      if (ri) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(WHITE, 0.45 * a); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -L * 0.15); ctx.lineTo(0, -L * 0.85); ctx.stroke(); }
      ctx.restore();
    }
  }
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, -w * 0.3, w * 1.1, col, 0.4 * a);
  ctx.restore();
}
/** A layered peony (round ruffled bloom). */
function peony(ctx, x, y, r, col, col2, solid, a, bloom = 1) {
  if (r < 1 || a <= 0.01 || bloom <= 0.01) return;
  const R = r * (0.3 + 0.7 * bloom);
  ctx.save(); ctx.translate(x, y);
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(solid, 0.9 * a); ctx.beginPath(); ctx.arc(0, 0, R * 1.08, 0, TAU); ctx.fill();
  for (const [k, c, n] of [[1, col, 8], [0.72, col2, 6], [0.45, col, 5]]) {
    ctx.fillStyle = rgba(c, 0.95 * a);
    for (let i = 0; i < n; i++) { const q = i * TAU / n + k * 2; ctx.beginPath(); ctx.arc(Math.cos(q) * R * k * 0.5, Math.sin(q) * R * k * 0.5, R * k * 0.55, 0, TAU); ctx.fill(); }
  }
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, R * 1.8, col, 0.35 * a);
  ctx.fillStyle = rgba('#ffe890', a); ctx.beginPath(); ctx.arc(0, 0, R * 0.16, 0, TAU); ctx.fill();
  ctx.restore();
}
/** A small glowing "+" (healing sparkle). */
function plus(ctx, x, y, s, col, a) {
  if (a <= 0.01) return;
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba('#5a1a3a', 0.6 * a); ctx.fillRect(x - s * 0.32, y - s - 1, s * 0.64, s * 2 + 2); ctx.fillRect(x - s - 1, y - s * 0.32, s * 2 + 2, s * 0.64);
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(col, a); ctx.fillRect(x - s * 0.22, y - s, s * 0.44, s * 2); ctx.fillRect(x - s, y - s * 0.22, s * 2, s * 0.44);
}

// ================================================================================================== basic: Petal Note
function basic(world, p, aim) {
  const b = S(p).basic, L = skLook((S(p).skill || {}).style), m = handPos(p, aim.angle);
  world.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: aim.angle, team: p.team || 'player', source: p, style: 'orb', speed: b.speed, dmg: b.dmg,
    color: L.c, core: WHITE, streak: L.solid, glow: 90, kind: 'holy', life: b.range / b.speed, radius: 14, size: 0.8,
    onHit(w, t, q) { w.particles.burst('spark', q.x, q.y - q.z, 8, { colors: [WHITE, L.c2, ...L.cols], speed: 0.9 }); } }));
  muzzleFx(world, m.x, m.y - m.z, aim.angle, L.c, 0.5);
  sfx(world, 'holy', p.x, { vol: 0.2, pitch: 1.9 + Math.random() * 0.2 });
}

// ================================================================================================== skill: Blossom Grace
function skill(world, p, aim) {
  const b = S(p).skill, L = skLook(b.style), sp = dcSkillSpot(world, p, aim), X = sp.x, Y = sp.y, R = b.r;
  p.facing = X >= p.x ? 1 : -1; p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'BLOSSOM GRACE', L.c2); shout(p, 'bloom', 0.8, 1.4);
  sfx(world, 'heal', X, { vol: 0.5, pitch: 1.15 }); sfx(world, 'holy', X, { vol: 0.35, pitch: 1.5 });
  world.fx.ring(X, Y, 10, R, L.solid, 0.4, 8); world.fx.ring(X, Y, 10, R * 0.95, L.c, 0.4, 5);
  const run = { x: X, y: Y, r: R, healed: [], amount: skillHeal(p), ticks: 0, tickHealed: 0 };
  for (const a of dcAllies(world, p)) if (Math.hypot(a.x - X, a.y - Y) <= R) { const got = dcHeal(world, p, a, run.amount); run.healed.push([a, got]); }
  // flowers: fixed seeds in the disc (no per-frame allocation)
  const FL = []; for (let i = 0; i < 34; i++) { const q = i * 2.399 + Math.random() * 0.3, rr = R * Math.sqrt((i + 0.5) / 34) * 0.9; FL.push([Math.cos(q) * rr, Math.sin(q) * rr * SQ, 12 + Math.random() * 10, Math.random() * TAU, i % L.cols.length, (i / 34) * 0.45 + Math.random() * 0.1]); }
  const RISE = []; for (let i = 0; i < 18; i++) RISE.push([Math.random() * TAU, Math.random() * 0.95, Math.random(), 0.35 + Math.random() * 0.4, i % L.cols.length]);
  spawnEffect(world, { x: X, y: Y, life: b.dur + 0.7, data: { tick: b.tick }, update(e, w, dt) {
    if (e.t >= b.dur) return;
    e.data.tick -= dt;
    if (e.data.tick <= 0) {
      e.data.tick += b.tick; run.ticks++;
      for (const a of dcAllies(w, p)) if (Math.hypot(a.x - X, a.y - Y) <= R) run.tickHealed += dcHeal(w, p, a, skillTick(p));
    }
    if (Math.random() < dt * 14) { const q = Math.random() * TAU, rr = Math.random() * R; w.particles.emit('spark', X + Math.cos(q) * rr, Y + Math.sin(q) * rr * SQ - 4, { n: 1, colors: [WHITE, L.c2, ...L.cols], speed: 0.35 }); }
  }, ground(e, ctx, w) {   // the flower field: a solid deep disc, a glowing rim, then the blossoms opening one after another
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 4) * (e.t < b.dur ? 1 : Math.max(0, 1 - (e.t - b.dur) / 0.7));
    if (k <= 0.01) return;
    ctx.save(); ctx.translate(X, Y);
    ctx.save(); ctx.scale(1, SQ);
    ctx.globalCompositeOperation = 'source-over';
    const g0 = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R);
    g0.addColorStop(0, rgba(L.solid, 0.75 * k)); g0.addColorStop(0.75, rgba(L.solid, 0.6 * k)); g0.addColorStop(1, rgba(L.d, 0.35 * k));
    ctx.fillStyle = g0; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.d, 0.85 * k); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 0, 0, R * 1.05, L.c, 0.4 * k);
    ctx.strokeStyle = rgba(L.c, 0.95 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(L.c3, 0.75 * k); ctx.lineWidth = 2; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -T * 30; ctx.beginPath(); ctx.arc(0, 0, R * 0.86, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < 2; i++) { const u = (T * 0.7 + i * 0.5) % 1; ctx.strokeStyle = rgba(L.c2, 0.6 * k * (1 - u)); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R * u, 0, TAU); ctx.stroke(); }
    ctx.restore();
    for (const [fx, fy, s, rot, ci, del] of FL) {
      const bl = Math.max(0, Math.min(1, (e.t - del) / 0.35)), sway = Math.sin(T * 2 + rot) * 0.15;
      blossom(ctx, fx, fy, s * (1 + 0.06 * Math.sin(T * 3 + rot)), rot + sway, L.cols[ci], L.c3, L.solid, k, bl, 5, 0.7);
    }
    ctx.globalCompositeOperation = 'lighter'; ctx.save(); ctx.scale(1, SQ); glow(ctx, 0, 0, R * 0.9, L.c2, 0.28 * k * (0.85 + 0.15 * Math.sin(T * 4))); ctx.restore();   // the field shines from inside
    ctx.restore();
  }, top(e, ctx, w) {   // petals and light motes rising out of the field; "+" sparkles over the allies inside
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 4) * (e.t < b.dur ? 1 : Math.max(0, 1 - (e.t - b.dur) / 0.7));
    if (k <= 0.01) return;
    ctx.save();
    for (const [q, rr, ph, spd, ci] of RISE) {
      const u = (ph + T * spd) % 1, x = X + Math.cos(q) * R * rr + Math.sin(T * 2 + q) * 10, y = Y + Math.sin(q) * R * rr * SQ - u * 150, a = k * Math.sin(u * Math.PI);
      if (ci % 2) blossom(ctx, x, y, 6, T * 2 + q, L.cols[ci], L.c3, L.solid, a, 1); else { ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 12, L.cols[ci], 0.8 * a); }
    }
    if (e.t < b.dur) for (const a of dcAllies(w, p)) {
      if (Math.hypot(a.x - X, a.y - Y) > R) continue;
      const h = (a.height || 100) * (a.scaleK || 1);
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, a.x, a.y - h * 0.45, h * 0.6, L.c, 0.22 * k);
      for (let i = 0; i < 2; i++) { const u = (T * 0.9 + i * 0.5 + (a.slot || 0) * 0.17) % 1; plus(ctx, a.x + (i ? 22 : -20), a.y - h * (0.4 + u * 0.8), 6, L.c2, k * Math.sin(u * Math.PI)); }
    }
    ctx.restore();
  }, lights(e, Lt) { if (e.t < b.dur + 0.3) Lt.add(X, Y - 20, R * 1.3, { color: L.c, intensity: 0.5, glow: 0.35 }); } });
  return run;
}

// ================================================================================================== ult: Hundred-Flower Blessing
function ult(world, p) {
  const b = S(p).ult, look = DC_ULT_LOOK[b.style] ? b.style : 'a', L = DC_ULT_LOOK[look], until = world.time + b.dur, h0 = p.height || 108;
  p.casting = Math.max(p.casting || 0, 0.4); p.poseF = 2; p.poseT = 0.7;
  floatLabel(world, p, 'HUNDRED-FLOWER BLESSING', L.c2); shout(p, 'blessing', 1, 2.2, true);
  world.fx.flashScreen && world.fx.flashScreen(L.c2, 0.2, 0.3);
  world.fx.ring(p.x, p.y, 20, 360, L.solid, 0.55, 10); world.fx.ring(p.x, p.y, 20, 340, L.c, 0.55, 7);
  world.particles.burst('spark', p.x, p.y - h0 * 0.6, 26, { colors: [WHITE, L.c2, ...L.cols], speed: 1.8 });
  sfx(world, 'blessing', p.x, { vol: 0.6, pitch: 1.1 }); sfx(world, 'heal', p.x, { vol: 0.5, pitch: 0.9 });
  const hv = ultHeal(p), got = [], t0 = world.time;
  for (const a of dcAllies(world, p)) {
    const g = dcHeal(world, p, a, hv);
    const k = b.cut / (1 - b.cut);   // Dong Tuna's straight cut (combat.js): dmg / (1 + k) = dmg x (1 - cut)
    a._dtnDef = Math.max(a._dtnDefUntil > world.time ? a._dtnDef || 0 : 0, k); a._dtnDefUntil = Math.max(a._dtnDefUntil || 0, until);
    a._dcBlessUntil = until; a._dcBlessLook = look; a._dcBlessT0 = world.time;
    got.push([a, g]);
    floatLabel(world, a, `DMG -${Math.round(b.cut * 100)}%`, L.c2);
  }
  const run = { look, heal: hv, got, until, cut: b.cut };
  p._dcUlt = run;
  const N = 120, SEED = []; for (let i = 0; i < N; i++) SEED.push([Math.random(), Math.random(), 0.25 + Math.random() * 0.45, 6 + Math.random() * 10, i % L.cols.length, Math.random() * TAU]);
  const SHOW = 2.6;   // the big screen-wide part; after it each ally keeps a soft flower aura while the buff lasts
  spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.6, topLayer: true, ground(e, ctx, w) {   // under each blessed ally
    const T = (w && w.time) || e.t;
    ctx.save();
    for (const [a] of got) {
      if (gone(a) || !(a._dcBlessUntil > w.time) || a._dcBlessT0 !== t0) continue;   // a later cast took over this ally
      const k = Math.min(1, e.t * 3) * Math.min(1, (a._dcBlessUntil - w.time) * 2), big = Math.max(0, 1 - e.t / SHOW);
      if (L.design === 'lotus') {   // a lotus opening under the feet
        ctx.save(); ctx.translate(a.x, a.y + 4); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.55 * k); ctx.beginPath(); ctx.arc(0, 0, 50 + 12 * big, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 70, L.c, 0.35 * k); ctx.restore();
        lotus(ctx, a.x, a.y + 10, 95 + 25 * big, L.c, L.c2, L.solid, 0.95 * k, Math.min(1, e.t * 1.6));   // wide enough that the petals show round the hero
      } else if (L.design === 'vines') {   // a golden ring of leaves + roots under the feet
        ctx.save(); ctx.translate(a.x, a.y + 2); ctx.scale(1, SQ);
        ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.9 * k); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(0, 0, 44, 0, TAU); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 44, T, T + 5.5); ctx.stroke(); glow(ctx, 0, 0, 60, L.c, 0.3 * k);
        ctx.restore();
      } else {   // sakura: a wreath of blossoms on the ground
        ctx.save(); ctx.translate(a.x, a.y + 2); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.45 * k); ctx.beginPath(); ctx.arc(0, 0, 46, 0, TAU); ctx.fill(); ctx.restore();
        for (let i = 0; i < 8; i++) { const q = i * TAU / 8 + T * 0.4; blossom(ctx, a.x + Math.cos(q) * 42, a.y + 2 + Math.sin(q) * 21, 9, q, L.cols[i % L.cols.length], L.c3, L.solid, k, Math.min(1, e.t * 2 - i * 0.05), 5, 0.7); }
      }
    }
    ctx.restore();
  }, top(e, ctx, w) {
    const T = (w && w.time) || e.t, big = Math.max(0, 1 - e.t / SHOW), R = w.camera.viewRect(60);
    ctx.save();
    if (big > 0.01) {   // the screen-wide moment: a soft tint + the design's own sky
      const a = Math.min(1, e.t * 3) * Math.min(1, big * 2.5);
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.d, 0.2 * a); ctx.fillRect(R.x, R.y, R.w, R.h);
      for (const [sx, sy, sp, s, ci, ph] of SEED) {
        if (L.design === 'petals') {   // petals raining and swirling down over the view
          const u = (sy + T * sp * 0.5) % 1, x = R.x + ((sx + Math.sin(T * 1.3 + ph) * 0.03) % 1) * R.w, y = R.y + R.h * (u * 1.1 - 0.05);
          blossom(ctx, x, y, s, T * 2 + ph, L.cols[ci], L.c3, L.solid, a * 0.95, 1, 5, 0.6 + 0.4 * Math.abs(Math.sin(T * 3 + ph)));
        } else if (L.design === 'lotus') {   // light motes rising like floating lotus lights
          const u = (sy + T * sp * 0.35) % 1, x = R.x + sx * R.w + Math.sin(T + ph) * 12, y = R.y + R.h * (1.05 - u * 1.1);
          ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.55 * a); ctx.beginPath(); ctx.arc(x, y, s * 0.55, 0, TAU); ctx.fill();
          ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, s * 2.2, L.cols[ci], 0.7 * a * Math.sin(u * Math.PI)); ctx.fillStyle = rgba(WHITE, 0.9 * a); ctx.beginPath(); ctx.arc(x, y, s * 0.3, 0, TAU); ctx.fill();
        } else {   // golden pollen sparkles drifting sideways + falling peony petals
          const u = (sy + T * sp * 0.4) % 1, x = R.x + ((sx + T * sp * 0.05) % 1) * R.w, y = R.y + R.h * (u * 1.1 - 0.05);
          if (ci % 2) { ctx.save(); ctx.translate(x, y); ctx.rotate(T * 2 + ph); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.8 * a); ctx.beginPath(); ctx.ellipse(0, 0, s * 0.8, s * 0.5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = rgba(L.cols[ci], 0.95 * a); ctx.beginPath(); ctx.ellipse(0, 0, s * 0.65, s * 0.38, 0, 0, TAU); ctx.fill(); ctx.restore(); }
          else { ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, s * 1.6, L.c, 0.6 * a); }
        }
      }
    }
    for (const [a] of got) {   // the flowers on each ally's body
      if (gone(a) || !(a._dcBlessUntil > w.time) || a._dcBlessT0 !== t0) continue;
      const k = Math.min(1, e.t * 3) * Math.min(1, (a._dcBlessUntil - w.time) * 2), h = (a.height || 100) * (a.scaleK || 1), cy = a.y - h * 0.5, ph = (a.slot || 0) * 1.3 + (a.id || 0);
      const kk = k * (0.55 + 0.45 * big), sz = 1 + 0.35 * big;
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, a.x, cy, h * (0.6 + 0.3 * big), L.c, 0.42 * kk);
      if (L.design === 'petals') {   // a wreath of blossoms circling the body (front half drawn over the hero)
        for (let i = 0; i < 6; i++) { const q = T * 1.6 + i * TAU / 6 + ph, y = cy + Math.sin(q * 0.5 + i) * h * 0.3; blossom(ctx, a.x + Math.cos(q) * h * 0.45, y + Math.sin(q) * 12, 13 * sz, q, L.cols[i % L.cols.length], L.c3, L.solid, kk * (0.6 + 0.4 * Math.sin(q)), Math.min(1, e.t * 2)); }
        blossom(ctx, a.x, a.y - h - 16, 17 * sz, T, L.c, L.c3, L.solid, kk, Math.min(1, e.t * 2));
      } else if (L.design === 'lotus') {   // a crescent halo over the head + petals floating up the body
        const hy2 = a.y - h - 16;
        ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.85 * kk); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(a.x, hy2, 18 * sz, Math.PI * 0.15, Math.PI * 1.25); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c3, kk); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(a.x, hy2, 18 * sz, Math.PI * 0.15, Math.PI * 1.25); ctx.stroke(); glow(ctx, a.x, hy2, 34 * sz, L.c3, 0.5 * kk);
        for (let i = 0; i < 4; i++) { const u = (T * 0.5 + i / 4 + ph * 0.1) % 1; lotus(ctx, a.x + Math.sin(T * 1.5 + i * 1.7) * h * 0.32, a.y - u * h * 1.05, 22 * sz, L.c, L.c2, L.solid, kk * Math.sin(u * Math.PI), 0.8); }
      } else {   // golden vines spiralling up the body with peonies opening on them, inside a golden shield shell
        ctx.lineCap = 'round';
        for (const [lw, col, comp] of [[7, L.solid, 'source-over'], [3.5, L.c, 'source-over'], [1.5, L.c2, 'lighter']]) {
          ctx.globalCompositeOperation = comp; ctx.strokeStyle = rgba(col, kk); ctx.lineWidth = lw; ctx.beginPath();
          for (let i = 0; i <= 24; i++) { const v = i / 24, q = v * 7 + T * 1.2 + ph, x = a.x + Math.cos(q) * h * 0.36 * (1 - v * 0.35), y = a.y - v * h * 1.02 * Math.min(1, e.t * 1.5); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
          ctx.stroke();
        }
        for (let i = 0; i < 4; i++) { const v = (i + 0.5) / 4, q = v * 7 + T * 1.2 + ph; peony(ctx, a.x + Math.cos(q) * h * 0.36 * (1 - v * 0.35), a.y - v * h * 1.02, 15 * sz, L.cols[i % L.cols.length], L.c2, L.solid, kk * (0.55 + 0.45 * Math.sin(q)), Math.min(1, e.t * 1.5 - v * 0.5)); }
        ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.5 * kk); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(a.x, cy, h * 0.5, h * 0.66, 0, 0, TAU); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c, 0.55 * kk); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(a.x, cy, h * 0.5, h * 0.66, 0, 0, TAU); ctx.stroke();
      }
      if (big > 0.2) for (let i = 0; i < 2; i++) { const u = (T + i * 0.5) % 1; plus(ctx, a.x + (i ? 24 : -24), a.y - h * (0.5 + u * 0.6), 6, L.c2, kk * Math.sin(u * Math.PI)); }
    }
    ctx.restore();
  }, lights(e, Lt) { for (const [a] of got) if (!gone(a) && a._dcBlessUntil > world.time) Lt.add(a.x, a.y - 50, 120, { color: L.c, intensity: 0.35, glow: 0.25 }); } });
  return run;
}

export const ABILITIES_DIAOCHAN = {
  diaochan_basic: { cast: basic },
  diaochan_skill: { cast: skill },
  diaochan_ult: { cast: ult },
};
// keep the foes helper for future use (bots / tests) without an unused-import lint
export const dcFoes = (world, p) => targetsFor(world, p.team || 'player').filter(live);
