// HUA TUO ฮัวโต๋ (C099, class mage = AD, ONE green feather whisk; MyTeam Warlords 2026-10-31). Art = design c099_huatuo #7
// (assets/src/c099_huatuo/install_hto_hero.py). User kit: "สกิล ฮีลหมู่ ออร่าสีเขียวเรืองแสงบนพื้นสวยๆ / อัลติ สภาพอากาศฮีล เครื่องหมาย + สีเขียว
// เรืองแสงลอยทั่ว map ฮีลพันธมิตรทุกคนทุก 2 วิ ตาม INT/2 แบบขงเบ้ง บังทอง (แต่เป็นฮีล) / สกิล 3 แบบ อัลติ 3 ดีไซน์".
//   huatuo_basic  Silver Needle      a thin glowing green acupuncture needle of light from the whisk (HeroProjectile 'shard'), `dmg` magic
//   huatuo_skill  Jade Herb Circle   a glowing GREEN AURA opens on the ground in a circle (radius r) at the aim (<= reach) for `dur` s: every
//                                    ally inside heals healBase + perInt x INT at once, then tickBase + tickPerInt x INT every `tick` s while
//                                    standing in it. Where it lands = Diao Chan's dcSkillSpot (abilities_diaochan.js: an ally picked with the
//                                    ally reticle, the aim point when a hurt ally is within r, else the spot covering the most missing HP).
//   huatuo_ult    Heaven's Remedy    a HEALING WEATHER for `dur` s (the Zhuge Liang East Wind / Pang Tong Ember Storm / Zhen Ji Bubble Rain
//                                    weather pattern, abilities_v10.js / abilities_zhenji.js): glowing green "+" signs over the whole view;
//                                    every `tick` s EVERY ally on the map (same team, alliesOf: heroes + summoned allies, the caster too) heals
//                                    weatherDmg(caster) + healBase = floor(INT / 2) (+ 0) - combat.js weatherDmg, the exact number their storms
//                                    deal, here as a heal (combat.js heal: capped at missing HP, downed allies are not healed).
//                                    One healing weather per team (world._healWeather[team]); a recast refreshes it (timer + numbers), never stacks.
//                                    It is NOT a damage storm: it never ends East Wind / Ember Storm / Yellow Sky / Heaven's Rain / Eternal Winter /
//                                    Skull Mist / Bubble Rain and they never end it (cutStorms only knows their own registries) - both can run.
//   Trait Pulse Reading              his SKILL heals restore +`lowBonus` (25 %) to allies below `below` (50 %) HP (never the weather ticks, so the
//                                    ult stays exactly INT/2).
// Looks: stats.skill.style (HT_SKILL_LOOK a Jade Herb leaves / b Golden Needle ring / c Spirit Gourd mist) and stats.ult.style (HT_ULT_LOOK,
// picked on its own, 3 DIFFERENT DESIGNS, same mechanics) a Jade Cross Rain (+ signs falling like rain, ripples where they land) /
// b Herbal Breeze (wind ribbons carrying leaves and + motes across the field, a leaf whirl round each ally) / c Lotus Light Sky (green lotus
// lights with + glyphs rising over the view, one lotus light bobbing over each ally's head).
// Every glow has a SOLID coloured layer under it (source-over) so it reads on bright / snowy maps (Mary / Emma / Rurik rule).
import { spawnEffect } from './entity.js';
import { heal, weatherDmg } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { dcAllies, dcSkillSpot } from './abilities_diaochan.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
export const HT_SKILL_LOOK = {
  a: { name: 'Jade Herb', motif: 'leaves', c: '#5aff8a', c2: '#eaffe8', c3: '#ffe27a', solid: '#17642e', d: '#06240f', cols: ['#6aff9a', '#b8ffb0', '#ffffff', '#3ae07a', '#ffe27a'] },
  b: { name: 'Golden Needle', motif: 'needles', c: '#9aff5a', c2: '#fffbe0', c3: '#ffd24a', solid: '#3c6610', d: '#162406', cols: ['#c8ff7a', '#ffe88a', '#ffffff', '#8aff5a', '#ffd24a'] },
  c: { name: 'Spirit Gourd', motif: 'gourd', c: '#4affc8', c2: '#e8fff8', c3: '#d0ff8a', solid: '#0a6456', d: '#04241f', cols: ['#6affd8', '#c8fff0', '#ffffff', '#3ae0b0', '#d0ff8a'] },
};
export const HT_ULT_LOOK = {
  a: { name: 'Jade Cross Rain', design: 'rain', c: '#5aff8a', c2: '#effff0', c3: '#ffe27a', solid: '#17642e', d: '#04200c', cols: ['#6aff9a', '#b8ffb0', '#ffffff', '#3ae07a'] },
  b: { name: 'Herbal Breeze', design: 'breeze', c: '#9aff6a', c2: '#f6ffe0', c3: '#ffd24a', solid: '#2e5e10', d: '#0e2006', cols: ['#a8ff6a', '#5ae07a', '#e8ffb0', '#ffd24a'] },
  c: { name: 'Lotus Light Sky', design: 'lotus', c: '#4affb8', c2: '#eafff6', c3: '#fff0a0', solid: '#0a5a4a', d: '#031e1a', cols: ['#6affc8', '#c8fff0', '#ffffff', '#fff0a0'] },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const int = (p) => (p && p.cs && p.cs.int) || 0;
const skLook = (style) => HT_SKILL_LOOK[style] || HT_SKILL_LOOK.a;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
export const htAllies = dcAllies;
/** His skill heal on one ally (trait Pulse Reading: +lowBonus below `below` HP). -> HP restored. */
export function htHeal(world, p, a, amt) {
  const T = p.hero.trait;
  if (T && T.lowBonus && a.hp < a.maxHp * (T.below || 0.5)) amt *= 1 + T.lowBonus;
  return heal(world, a, Math.max(1, Math.round(amt)), p) || 0;
}
export const skillHeal = (p) => { const b = S(p).skill; return b.healBase + b.perInt * int(p); };
export const skillTick = (p) => { const b = S(p).skill; return b.tickBase + b.tickPerInt * int(p); };
/** One weather tick on one ally = combat.js weatherDmg (floor(INT/2), the Zhuge Liang / Pang Tong storm number) + the flat healBase (0). */
export const weatherHeal = (p, B) => weatherDmg(p) + ((B && B.healBase) || 0);

// ---------------------------------------------------------------------------------------------------- drawing helpers
/** A glowing "+" sign: a solid dark cross under it (bright maps), the coloured cross, a white core and a soft glow. */
function cross(ctx, x, y, s, col, solid, a, rot = 0) {
  if (s < 1 || a <= 0.01) return;
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(solid, 0.85 * a);
  ctx.fillRect(-s * 0.36, -s - 2, s * 0.72, s * 2 + 4); ctx.fillRect(-s - 2, -s * 0.36, s * 2 + 4, s * 0.72);
  ctx.fillStyle = rgba(col, a); ctx.fillRect(-s * 0.25, -s, s * 0.5, s * 2); ctx.fillRect(-s, -s * 0.25, s * 2, s * 0.5);
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(WHITE, 0.75 * a); ctx.fillRect(-s * 0.1, -s * 0.8, s * 0.2, s * 1.6); ctx.fillRect(-s * 0.8, -s * 0.1, s * 1.6, s * 0.2);
  glow(ctx, 0, 0, s * 2.6, col, 0.5 * a);
  ctx.restore();
}
/** A herb leaf (pointed oval with a midrib), solid edge under it. */
function leaf(ctx, x, y, s, rot, col, solid, a) {
  if (s < 1 || a <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(solid, 0.9 * a); ctx.beginPath(); ctx.moveTo(-s * 1.15, 0); ctx.quadraticCurveTo(0, -s * 0.72, s * 1.15, 0); ctx.quadraticCurveTo(0, s * 0.72, -s * 1.15, 0); ctx.fill();
  ctx.fillStyle = rgba(col, 0.95 * a); ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * 0.55, s, 0); ctx.quadraticCurveTo(0, s * 0.55, -s, 0); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(WHITE, 0.6 * a); ctx.lineWidth = Math.max(1, s * 0.12); ctx.beginPath(); ctx.moveTo(-s * 0.8, 0); ctx.lineTo(s * 0.8, 0); ctx.stroke();
  ctx.restore();
}
/** A glowing acupuncture needle of light standing upright (gold head, light shaft). */
function needle(ctx, x, y, h, col, head, solid, a) {
  if (a <= 0.01) return;
  ctx.save(); ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(solid, 0.9 * a); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
  ctx.strokeStyle = rgba(col, a); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(WHITE, 0.8 * a); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, y - 2); ctx.lineTo(x, y - h + 2); ctx.stroke();
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(solid, a); ctx.beginPath(); ctx.arc(x, y - h, 5.5, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(head, a); ctx.beginPath(); ctx.arc(x, y - h, 3.8, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y - h, 16, head, 0.7 * a); glow(ctx, x, y, 14, col, 0.5 * a);
  ctx.restore();
}
/** A medicine gourd (two stacked rounds + a stopper), solid outline, glowing jade body. */
function gourd(ctx, x, y, s, col, col2, solid, a, tilt = 0) {
  if (a <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(solid, 0.95 * a);
  ctx.beginPath(); ctx.arc(0, s * 0.35, s * 0.62, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(0, -s * 0.42, s * 0.42, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(col, 0.95 * a);
  ctx.beginPath(); ctx.arc(0, s * 0.35, s * 0.52, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(0, -s * 0.42, s * 0.33, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba('#8a5a2a', a); ctx.fillRect(-s * 0.12, -s * 0.95, s * 0.24, s * 0.22);
  ctx.strokeStyle = rgba('#ffd24a', a); ctx.lineWidth = Math.max(1.5, s * 0.08); ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * 0.06); ctx.lineTo(s * 0.3, -s * 0.06); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(col2, 0.7 * a); ctx.beginPath(); ctx.ellipse(-s * 0.2, s * 0.2, s * 0.14, s * 0.24, 0.4, 0, TAU); ctx.fill();
  glow(ctx, 0, 0, s * 1.8, col, 0.45 * a);
  ctx.restore();
}
/** A green lotus light (a small lotus cup) carrying a glowing + glyph. */
function lotusLight(ctx, x, y, s, col, col2, solid, a) {
  if (a <= 0.01) return;
  ctx.save(); ctx.translate(x, y);
  ctx.globalCompositeOperation = 'source-over'; glow(ctx, 0, -s * 0.4, s * 1.6, solid, 0.45 * a);   // solid halo under the light (bright maps)
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, -s * 0.4, s * 2.4, col, 0.35 * a);
  for (const [n, sw, sh, c, al] of [[5, 1.0, 1.0, solid, 0.95], [5, 0.85, 0.85, col, 0.95], [3, 0.6, 0.7, col2, 0.9]]) {
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) - 0.5 : 0, ang = u * 1.9, L = s * sh;
      ctx.save(); ctx.rotate(ang); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(c, al * a);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-s * 0.32 * sw, -L * 0.55, 0, -L); ctx.quadraticCurveTo(s * 0.32 * sw, -L * 0.55, 0, 0); ctx.fill(); ctx.restore();
    }
  }
  cross(ctx, 0, -s * 1.15, s * 0.42, col2, solid, a);
  ctx.restore();
}

// ================================================================================================== basic: Silver Needle
function basic(world, p, aim) {
  const b = S(p).basic, L = skLook((S(p).skill || {}).style), m = handPos(p, aim.angle);
  world.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: aim.angle, team: p.team || 'player', source: p, style: 'shard', speed: b.speed, dmg: b.dmg,
    color: L.c, core: WHITE, streak: L.solid, glow: 80, kind: 'holy', life: b.range / b.speed, radius: 12, size: 0.65,
    onHit(w, t, q) { w.particles.burst('spark', q.x, q.y - q.z, 7, { colors: [WHITE, L.c2, ...L.cols], speed: 0.9 }); } }));
  muzzleFx(world, m.x, m.y - m.z, aim.angle, L.c, 0.45);
  sfx(world, 'holy', p.x, { vol: 0.2, pitch: 2.1 + Math.random() * 0.2 });
}

// ================================================================================================== skill: Jade Herb Circle
function skill(world, p, aim) {
  const b = S(p).skill, L = skLook(b.style), sp = dcSkillSpot(world, p, aim), X = sp.x, Y = sp.y, R = b.r;
  p.facing = X >= p.x ? 1 : -1; p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'JADE HERB CIRCLE', L.c2); shout(p, 'herb', 0.8, 1.4);
  sfx(world, 'heal', X, { vol: 0.5, pitch: 1.0 }); sfx(world, 'holy', X, { vol: 0.35, pitch: 1.35 });
  world.fx.ring(X, Y, 10, R, L.solid, 0.4, 8); world.fx.ring(X, Y, 10, R * 0.95, L.c, 0.4, 5);
  const run = { x: X, y: Y, r: R, healed: [], amount: skillHeal(p), ticks: 0, tickHealed: 0, look: b.style };
  for (const a of htAllies(world, p)) if (Math.hypot(a.x - X, a.y - Y) <= R) { const got = htHeal(world, p, a, run.amount); run.healed.push([a, got]); }
  // fixed seeds (no per-frame allocation)
  const LV = []; for (let i = 0; i < 26; i++) LV.push([Math.random() * TAU, 0.25 + Math.random() * 0.7, 7 + Math.random() * 7, i % L.cols.length, Math.random() * TAU, 0.4 + Math.random() * 0.5]);
  const RISE = []; for (let i = 0; i < 16; i++) RISE.push([Math.random() * TAU, Math.random() * 0.95, Math.random(), 0.35 + Math.random() * 0.4, i % L.cols.length]);
  const NN = 12;
  spawnEffect(world, { x: X, y: Y, life: b.dur + 0.7, data: { tick: b.tick }, update(e, w, dt) {
    if (e.t >= b.dur) return;
    e.data.tick -= dt;
    if (e.data.tick <= 0) {
      e.data.tick += b.tick; run.ticks++;
      for (const a of htAllies(w, p)) if (Math.hypot(a.x - X, a.y - Y) <= R) run.tickHealed += htHeal(w, p, a, skillTick(p));
    }
    if (Math.random() < dt * 14) { const q = Math.random() * TAU, rr = Math.random() * R; w.particles.emit('spark', X + Math.cos(q) * rr, Y + Math.sin(q) * rr * SQ - 4, { n: 1, colors: [WHITE, L.c2, ...L.cols], speed: 0.35 }); }
  }, ground(e, ctx, w) {   // the aura: a solid deep-green disc, a glowing rim, a turning rune ring, a big "+" seal, then the look's motif
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 4) * (e.t < b.dur ? 1 : Math.max(0, 1 - (e.t - b.dur) / 0.7));
    if (k <= 0.01) return;
    ctx.save(); ctx.translate(X, Y);
    ctx.save(); ctx.scale(1, SQ);
    ctx.globalCompositeOperation = 'source-over';
    const g0 = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R);
    g0.addColorStop(0, rgba(L.solid, 0.8 * k)); g0.addColorStop(0.75, rgba(L.solid, 0.62 * k)); g0.addColorStop(1, rgba(L.d, 0.4 * k));
    ctx.fillStyle = g0; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.d, 0.9 * k); ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    // the big healing seal: a + in the middle (solid then glowing)
    const P = R * 0.42, pw = R * 0.13;
    ctx.fillStyle = rgba(L.d, 0.7 * k); ctx.fillRect(-pw - 3, -P - 3, pw * 2 + 6, P * 2 + 6); ctx.fillRect(-P - 3, -pw - 3, P * 2 + 6, pw * 2 + 6);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 0, 0, R * 1.05, L.c, 0.45 * k);
    const pul = 0.75 + 0.25 * Math.sin(T * 4);
    ctx.fillStyle = rgba(L.c, 0.55 * k * pul); ctx.fillRect(-pw, -P, pw * 2, P * 2); ctx.fillRect(-P, -pw, P * 2, pw * 2);
    ctx.strokeStyle = rgba(L.c, 0.95 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(L.c3, 0.8 * k); ctx.lineWidth = 2.5; ctx.setLineDash([16, 9]); ctx.lineDashOffset = -T * 32; ctx.beginPath(); ctx.arc(0, 0, R * 0.85, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = rgba(L.c2, 0.5 * k); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, R * 0.62, 0, TAU); ctx.stroke();
    for (let i = 0; i < 2; i++) { const u = (T * 0.7 + i * 0.5) % 1; ctx.strokeStyle = rgba(L.c2, 0.6 * k * (1 - u)); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R * u, 0, TAU); ctx.stroke(); }
    if (L.motif === 'needles') {   // meridian lines: a star joining the needles round the rim
      ctx.strokeStyle = rgba(L.c3, 0.55 * k); ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i <= NN; i++) { const q = (i * 5 % NN) * TAU / NN + T * 0.25; i ? ctx.lineTo(Math.cos(q) * R * 0.9, Math.sin(q) * R * 0.9) : ctx.moveTo(Math.cos(q) * R * 0.9, Math.sin(q) * R * 0.9); }
      ctx.stroke();
    }
    ctx.restore();
    if (L.motif === 'leaves') {   // herb leaves spiralling slowly over the aura
      for (const [q0, rr, s, ci, rot, sp2] of LV) { const q = q0 + T * sp2, gx = Math.cos(q) * R * rr, gy = Math.sin(q) * R * rr * SQ; leaf(ctx, gx, gy, s, q + rot, L.cols[ci], L.solid, k); }
    } else if (L.motif === 'needles') {   // golden needles of light standing round the rim, back half first
      for (let i = 0; i < NN; i++) { const q = i * TAU / NN + T * 0.25, nx = Math.cos(q) * R * 0.9, ny = Math.sin(q) * R * 0.9 * SQ, rise = Math.min(1, Math.max(0, e.t * 3 - i * 0.08)); needle(ctx, nx, ny, (34 + 8 * Math.sin(T * 3 + i)) * rise, L.c, L.c3, L.solid, k * rise); }
    } else {   // spirit gourd: mist puffs drifting on the aura
      for (const [q0, rr, s, ci, rot, sp2] of LV) { const q = q0 + T * sp2 * 0.6, gx = Math.cos(q) * R * rr, gy = Math.sin(q) * R * rr * SQ; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.35 * k); ctx.beginPath(); ctx.ellipse(gx, gy, s * 2.2, s, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, gx, gy, s * 3, L.cols[ci], 0.4 * k * (0.6 + 0.4 * Math.sin(T * 2 + rot))); }
    }
    ctx.restore();
  }, top(e, ctx, w) {   // light rising out of the aura; the gourd pouring; "+" sparkles over the allies inside
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 4) * (e.t < b.dur ? 1 : Math.max(0, 1 - (e.t - b.dur) / 0.7));
    if (k <= 0.01) return;
    ctx.save();
    for (const [q, rr, ph, spd, ci] of RISE) {
      const u = (ph + T * spd) % 1, x = X + Math.cos(q) * R * rr + Math.sin(T * 2 + q) * 10, y = Y + Math.sin(q) * R * rr * SQ - u * 150, a = k * Math.sin(u * Math.PI);
      if (ci % 2) { if (L.motif === 'leaves') leaf(ctx, x, y, 7, T * 3 + q, L.cols[ci], L.solid, a); else cross(ctx, x, y, 5, L.cols[ci], L.solid, a); }
      else { ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 12, L.cols[ci], 0.8 * a); }
    }
    if (L.motif === 'gourd') {   // a big medicine gourd floating over the centre, tipped, pouring a glowing stream of mist into the aura
      const gy = Y - 150 + Math.sin(T * 2) * 6, tilt = 2.4;
      ctx.globalCompositeOperation = 'lighter';
      const sg = ctx.createLinearGradient(X, gy, X, Y); sg.addColorStop(0, rgba(L.c2, 0.75 * k)); sg.addColorStop(1, rgba(L.c, 0.1 * k));
      ctx.fillStyle = sg; ctx.beginPath(); ctx.moveTo(X + 14, gy + 10); ctx.lineTo(X + 4 - 20, Y); ctx.lineTo(X + 4 + 28, Y); ctx.lineTo(X + 24, gy + 10); ctx.fill();
      gourd(ctx, X + 22, gy, 30, L.c, L.c2, L.solid, k, tilt);
    }
    if (e.t < b.dur) for (const a of htAllies(w, p)) {
      if (Math.hypot(a.x - X, a.y - Y) > R) continue;
      const h = (a.height || 100) * (a.scaleK || 1);
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, a.x, a.y - h * 0.45, h * 0.6, L.c, 0.22 * k);
      for (let i = 0; i < 2; i++) { const u = (T * 0.9 + i * 0.5 + (a.slot || 0) * 0.17) % 1; cross(ctx, a.x + (i ? 22 : -20), a.y - h * (0.4 + u * 0.8), 6, L.c2, L.solid, k * Math.sin(u * Math.PI)); }
    }
    ctx.restore();
  }, lights(e, Lt) { if (e.t < b.dur + 0.3) Lt.add(X, Y - 20, R * 1.3, { color: L.c, intensity: 0.5, glow: 0.35 }); } });
  return run;
}

// ================================================================================================== ult: Heaven's Remedy (healing weather)
function ult(world, p) {
  const b = S(p).ult, look = HT_ULT_LOOK[b.style] ? b.style : 'a', L = HT_ULT_LOOK[look], key = p.team || 'player', h0 = p.height || 108;
  const reg = world._healWeather || (world._healWeather = {});
  p.casting = Math.max(p.casting || 0, 0.4); p.poseF = 2; p.poseT = 0.6;
  floatLabel(world, p, "HEAVEN'S REMEDY", L.c2); shout(p, 'remedy', 1, 2.2, true);
  world.fx.flashScreen && world.fx.flashScreen('#e8ffe8', 0.2, 0.35);
  world.fx.ring(p.x, p.y, 20, 360, L.solid, 0.55, 10); world.fx.ring(p.x, p.y, 20, 340, L.c, 0.55, 7);
  world.particles.burst('spark', p.x, p.y - h0 * 0.6, 24, { colors: [WHITE, L.c2, ...L.cols], speed: 1.8 });
  sfx(world, 'blessing', p.x, { vol: 0.6, pitch: 1.0 }); sfx(world, 'heal', p.x, { vol: 0.5, pitch: 0.85 });
  const cur = reg[key];
  if (cur && !cur.dead && cur.data.left > 0) {   // recast: refresh the weather (timer + numbers + design), never a second one
    const d = cur.data; d.src = p; d.b = b; d.left = b.dur; d.tick = b.tick; d.look = look; d.refreshed = (d.refreshed || 0) + 1;
    return cur;
  }
  // fixed seeds, positions from the time (no per-frame allocation); the 3 designs read the same seeds differently
  const N = 150, SEED = []; for (let i = 0; i < N; i++) SEED.push([Math.random(), Math.random(), 0.3 + Math.random() * 0.5, 6 + Math.random() * 10, i % 4, Math.random() * TAU]);
  reg[key] = spawnEffect(world, { x: p.x, y: p.y, life: 1e9, topLayer: true, data: { src: p, b, look, left: b.dur, tick: b.tick, ticks: 0, healed: 0, fade: 0, allies: [], pulseT: -9, lastTick: [], want: 0 }, update(e, w, dt) {
    const d = e.data, B = d.b, src = d.src;
    d.left -= dt; d.tick -= dt;
    const on = d.left > -dt * 0.5;
    d.fade = Math.max(0, Math.min(1, d.fade + (on ? dt / 0.6 : -dt / 1.5)));
    const al = d.allies; al.length = 0;
    if (!on) { if (d.fade <= 0) { e.t = e.life; if (reg[key] === e) reg[key] = null; } return; }
    for (const a of htAllies(w, src)) al.push(a);
    if (d.tick <= dt * 0.5) {   // the Zhuge Liang / Pang Tong tick, as a heal: every B.tick s, floor(INT/2) (+ healBase) on every ally
      d.tick += B.tick; d.ticks++; d.pulseT = w.time;
      const amt = weatherHeal(src, B), LL = HT_ULT_LOOK[d.look]; d.want = amt; d.lastTick = [];   // lastTick: what each ally got this tick (tests)
      for (const a of al) {
        const got = heal(w, a, amt, src) || 0; d.lastTick.push([a, got]); d.healed += got;
        const ah = (a.height || 100) * (a.scaleK || 1);
        w.particles.burst('spark', a.x, a.y - ah * 0.5, 6, { colors: [WHITE, LL.c2, ...LL.cols], speed: 0.8 });
      }
      sfx(w, 'heal', src.x, { vol: 0.28, pitch: 1.3 + Math.random() * 0.3 });
    }
  }, ground(e, ctx, w) {   // a glowing green healing circle under every ally (brighter on each tick)
    const d = e.data; if (!(d.fade > 0.01)) return; const LL = HT_ULT_LOOK[d.look], T = (w && w.time) || e.t, pu = Math.max(0, 1 - (w.time - d.pulseT) / 0.7);
    ctx.save();
    for (const a of d.allies) {
      if (gone(a)) continue;
      ctx.save(); ctx.translate(a.x, a.y + 2); ctx.scale(1, SQ);
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(LL.solid, (0.4 + 0.2 * pu) * d.fade); ctx.beginPath(); ctx.arc(0, 0, 44, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(LL.d, 0.8 * d.fade); ctx.lineWidth = 6; ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(LL.c, 0.9 * d.fade); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 44, T * 1.5, T * 1.5 + 5.2); ctx.stroke();
      glow(ctx, 0, 0, 62, LL.c, (0.25 + 0.4 * pu) * d.fade);
      if (pu > 0) { ctx.strokeStyle = rgba(LL.c2, pu * d.fade); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 44 + (1 - pu) * 50, 0, TAU); ctx.stroke(); }
      if (LL.design === 'rain') for (let i = 0; i < 2; i++) { const u = (T * 0.8 + i * 0.5 + a.x * 0.003) % 1; ctx.strokeStyle = rgba(LL.cols[i], 0.7 * d.fade * (1 - u)); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 14 + 46 * u, 0, TAU); ctx.stroke(); }   // ripples where the + rain lands
      ctx.restore();
    }
    ctx.restore();
  }, top(e, ctx, w) {   // the weather over the whole view (design a / b / c) + on each ally a tick pulse
    const d = e.data; if (!(d.fade > 0.01)) return; const LL = HT_ULT_LOOK[d.look], T = (w && w.time) || e.t, R = w.camera.viewRect(60), a = d.fade;
    const pu = Math.max(0, 1 - (w.time - d.pulseT) / 0.7);
    ctx.save();
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(LL.d, 0.3 * a); ctx.fillRect(R.x, R.y, R.w, R.h);   // a deeper tint so the weather reads on snow
    ctx.globalCompositeOperation = 'lighter';
    const sh = ctx.createLinearGradient(R.x, R.y, R.x, R.y + R.h);
    sh.addColorStop(0, rgba(LL.c, 0.12 * a * (1 + pu))); sh.addColorStop(1, rgba(LL.cols[1], 0.04 * a)); ctx.fillStyle = sh; ctx.fillRect(R.x, R.y, R.w, R.h);
    if (LL.design === 'rain') {   // a) Jade Cross Rain: + signs falling steadily like rain with short light streaks above them
      for (const [sx, sy, sp, s, ci, ph] of SEED) {
        const u = (sy + T * sp * 0.32) % 1, x = R.x + ((sx + Math.sin(T * 0.6 + ph) * 0.01) % 1) * R.w, y = R.y + R.h * (u * 1.1 - 0.05);
        const k = Math.min(1, u * 8) * (u > 0.92 ? (1 - u) * 12 : 1);
        ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(LL.solid, 0.45 * a * k); ctx.lineWidth = s * 0.45; ctx.beginPath(); ctx.moveTo(x, y - s * 1.5); ctx.lineTo(x, y - s * 5.5); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(LL.cols[ci], 0.5 * a * k); ctx.lineWidth = s * 0.25; ctx.beginPath(); ctx.moveTo(x, y - s * 1.5); ctx.lineTo(x, y - s * 5.5); ctx.stroke();
        cross(ctx, x, y, s * 1.35, ci === 2 ? LL.c : LL.cols[ci], LL.solid, a * k, Math.sin(T + ph) * 0.15);
      }
    } else if (LL.design === 'breeze') {   // b) Herbal Breeze: wind ribbons sweeping across, leaves and + motes carried along them
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {   // full-width wind ribbons: a solid band, the coloured band, then bright dashes running along with the wind
        const yb = R.y + R.h * (0.1 + i * 0.16), ph2 = i * 1.7;
        for (const [lw, col, al, comp, dash] of [[14, LL.solid, 0.5, 'source-over', 0], [7, LL.cols[i % 4], 0.6, 'source-over', 0], [3, WHITE, 0.85, 'lighter', 1]]) {
          ctx.globalCompositeOperation = comp; ctx.strokeStyle = rgba(col, al * a); ctx.lineWidth = lw;
          if (dash) { ctx.setLineDash([90, 140]); ctx.lineDashOffset = -T * 420 * (0.8 + i * 0.08); }
          ctx.beginPath();
          for (let j = 0; j <= 40; j++) { const xx = R.x - 40 + j * (R.w + 80) / 40, yy = yb + Math.sin(xx * 0.006 + ph2 + T * 1.2) * 34; j ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
          ctx.stroke(); ctx.setLineDash([]);
        }
      }
      for (const [sx, sy, sp, s, ci, ph] of SEED) {
        const u = (sx + T * sp * 0.22) % 1, x = R.x + R.w * (u * 1.1 - 0.05), y = R.y + R.h * sy + Math.sin(T * 2 + ph + u * 9) * 30;
        const k = Math.min(1, u * 8) * (u > 0.92 ? (1 - u) * 12 : 1);
        if (ci % 2) leaf(ctx, x, y, s * 1.4, T * 4 + ph, LL.cols[ci], LL.solid, a * k); else cross(ctx, x, y, s * 0.8, LL.c, LL.solid, a * k, T * 2 + ph);
      }
    } else {   // c) Lotus Light Sky: green lotus lights with + glyphs rising slowly from the ground to the sky
      for (const [sx, sy, sp, s, ci, ph] of SEED) {
        if (ci === 3) continue;   // fewer, bigger lights
        const u = (sy + T * sp * 0.12) % 1, x = R.x + sx * R.w + Math.sin(T * 0.9 + ph) * 14, y = R.y + R.h * (1.05 - u * 1.12);
        const k = Math.min(1, u * 6) * (u > 0.88 ? (1 - u) * 8 : 1);
        lotusLight(ctx, x, y, 12 + s * 1.5, ci === 1 ? '#3ae0a0' : LL.c, LL.c2, LL.solid, a * k);
      }
    }
    for (const al of d.allies) {   // every ally: a soft green glow, the design's own touch, a big + pulse on each tick
      if (gone(al)) continue;
      const ah = (al.height || 100) * (al.scaleK || 1), cy = al.y - ah * 0.5, ph = (al.slot || 0) * 1.3 + (al.id || 0);
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, al.x, cy, ah * (0.6 + 0.3 * pu), LL.c, (0.3 + 0.35 * pu) * a);
      if (LL.design === 'breeze') for (let i = 0; i < 4; i++) { const q = T * 2.4 + i * TAU / 4 + ph, y = cy + Math.sin(q * 0.5 + i) * ah * 0.35; leaf(ctx, al.x + Math.cos(q) * ah * 0.42, y + Math.sin(q) * 10, 8, q, LL.cols[i], LL.solid, a * (0.55 + 0.45 * Math.sin(q))); }
      else if (LL.design === 'lotus') lotusLight(ctx, al.x, al.y - ah - 22 + Math.sin(T * 2 + ph) * 5, 15, LL.c, LL.c2, LL.solid, a);
      else for (let i = 0; i < 2; i++) { const u = (T * 0.8 + i * 0.5 + ph * 0.1) % 1; cross(ctx, al.x + (i ? 24 : -24), al.y - ah * (0.3 + u * 0.8), 6, LL.c2, LL.solid, a * Math.sin(u * Math.PI)); }
      if (pu > 0) cross(ctx, al.x, al.y - ah - 30 - (1 - pu) * 40, 14 + 6 * pu, LL.c2, LL.solid, a * pu);
    }
    ctx.restore();
  }, lights(e, Lt) { const d = e.data; if (d.fade > 0.05) for (const al of d.allies) if (!gone(al)) Lt.add(al.x, al.y - 50, 120, { color: HT_ULT_LOOK[d.look].c, intensity: 0.3 * d.fade, glow: 0.25 }); } });
  return reg[key];
}

export const ABILITIES_HUATUO = {
  huatuo_basic: { cast: basic },
  huatuo_skill: { cast: skill },
  huatuo_ult: { cast: ult },
};
