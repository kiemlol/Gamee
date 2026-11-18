// GUAN YINPING กวนอิ๋นผิง (C041, class spearman = SP, guandao; MyTeam Warlords 2026-10-31). Art = design c_guanyinping #3
// (assets/src/c_guanyinping/install_gyp_hero.py). User kit: "สกิล กดบัฟ เมื่อโจมตีจะดูดเลือด 25% ของดาเมจที่ทำได้ 10 วิ / อัลติ ปักง้าวเรืองแสง
// ลงมาเสียบที่พื้นดิน หลายเล่ม ติดเลือดไหล / ทำสกิล 3 แบบ".
//   basic              guanyu_basic (a wide guandao sweep), her own basic stats
//   guanyinping_skill  Tiger's Blood    for `dur` (10) s every hit she lands (not DoTs) heals her `steal` (25%) of the damage dealt
//                                       (KIT_HOOKS.onHit.guanyinping); a glowing aura + a turning seal, green heal sparks on every steal
//   guanyinping_ult    Rain of Guandao  `blades` (18) see-through glowing ghosts of HER OWN guandao rain down fast (`gap` s apart) over
//                                       the aim (<= reach, spread within r), each a different colour, and stab into the ground: each
//                                       impact hits every foe within `hitR` for `dmg` and adds BLEED +`bleedLv` (effects.js 'bleed');
//                                       the blades stay stuck glowing `stay` s, then fade
// Skill looks (stats.skill.style): a Jade dragon (green + gold)  b Crimson (blood red + gold)  c Golden (gold + white).
// Ult looks (stats.ult.style) = colour cycles, all multi-colour: a Rainbow (default)  b Jade sky  c Crimson gold (GYP_ULT_COLORS).
// Every glow has a SOLID coloured layer under it (source-over) so it reads on bright maps.
import { spawnEffect } from './entity.js';
import { KIT_HOOKS, heal, dealDamage, targetsFor, areaFoe } from './combat.js';
import { addEffect } from './effects.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
import { sfx, floatLabel } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
export const GYP_LOOK = {
  a: { name: 'Jade Dragon', c: '#3adf7a', c2: '#e8ffb8', solid: '#1a8a48', d: '#06381a' },
  b: { name: 'Crimson', c: '#ff2a4a', c2: '#ffd06a', solid: '#b0162e', d: '#3a0010' },
  c: { name: 'Golden', c: '#ffc83a', c2: '#fff6d8', solid: '#c8860e', d: '#4a2a00' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable && !(e.hp <= 0);
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

// ================================================================================================== skill: Tiger's Blood
// lifesteal on every landed hit while the buff is on (DoTs never reach onHit)
KIT_HOOKS.onHit.guanyinping = (world, p, target, dmg) => {
  if (!(p._gypStealUntil > world.time) || !(dmg > 0)) return;
  const amt = dmg * (p._gypSteal || 0.25); if (amt <= 0) return;
  const got = heal(world, p, amt, p) || 0;
  p._gypStolen = (p._gypStolen || 0) + got; p._gypDealt = (p._gypDealt || 0) + dmg; p._gypSteals = (p._gypSteals || 0) + 1;
  const L = GYP_LOOK[(S(p).skill || {}).style] || GYP_LOOK.a, h = (p.height || 108) * (p.scaleK || 1);
  // green heal sparks fly from the hit foe into her chest
  if (world.particles && target) world.particles.burst('spark', target.x, target.y - (target.height || 80) * 0.5, 6, { colors: ['#7aff8a', WHITE, L.c2], speed: 1.4 });
  if (world.particles) world.particles.burst('spark', p.x, p.y - h * 0.5, 5, { colors: ['#5aff6a', '#c8ffc8'], speed: 0.9 });
};

function skill(world, p) {
  const b = S(p).skill, L = GYP_LOOK[b.style] || GYP_LOOK.a;
  p._gypStealUntil = world.time + b.dur; p._gypSteal = b.steal;
  p.poseF = 2; p.poseT = 0.4; p.casting = Math.max(p.casting || 0, 0.2);
  floatLabel(world, p, "TIGER'S BLOOD!", L.c2); shout(p, 'blood', 0.8, 1.4);
  world.fx.ring(p.x, p.y, 10, 150, L.c, 0.45, 10); world.particles.burst('spark', p.x, p.y - 60, 28, { colors: [WHITE, L.c2, L.c], speed: 2 });
  sfx(world, 'buff', p.x, { pitch: 0.9, vol: 0.55 }); sfx(world, 'whoosh', p.x, { pitch: 1.3, vol: 0.35 });
  if (p._gypFx && !p._gypFx.dead) p._gypFx.t = p._gypFx.life;
  p._gypFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, sortBias: -2, update(e) { if (gone(p) || p._gypFx !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
    ground(e, ctx, w) {   // a turning tiger seal under her feet: solid ring first, then the glow
      if (p._gypFx !== e) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t;
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ);
      ctx.fillStyle = rgba(L.solid, 0.22 * k); ctx.beginPath(); ctx.arc(0, 0, 80, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(L.d, 0.8 * k); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 76, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 84); g.addColorStop(0, rgba(L.c, 0.38 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 84, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 74, 0, TAU); ctx.stroke();
      ctx.rotate(T * 1.4); ctx.strokeStyle = rgba(L.c, 0.95 * k); ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0, 0, 60, i * TAU / 4, i * TAU / 4 + 1.0); ctx.stroke(); }
      ctx.fillStyle = rgba(L.c2, 0.9 * k);   // four little crescent blades on the ring (the guandao head)
      for (let i = 0; i < 4; i++) { ctx.save(); ctx.rotate(i * TAU / 4 + 0.5); ctx.beginPath(); ctx.moveTo(60, -10); ctx.quadraticCurveTo(80, 0, 60, 10); ctx.quadraticCurveTo(68, 0, 60, -10); ctx.fill(); ctx.restore(); }
      ctx.restore();
    }, render(e, ctx, w) {   // a body aura + motes rising round her + a soft heartbeat pulse
      if (p._gypFx !== e) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t, h = (p.height || 108) * (p.scaleK || 1);
      const beat = 0.8 + 0.2 * Math.max(0, Math.sin(T * 6));
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - h * 0.5, h * 1.1, L.c, 0.62 * k * beat); glow(ctx, p.x, p.y - h * 0.45, h * 0.6, L.c2, 0.3 * k * beat);
      ctx.lineCap = 'round';   // three rising ribbons of light round her (solid stroke first, glow on top)
      for (let i = 0; i < 3; i++) { const q = T * 2.2 + i * TAU / 3, x = p.x + Math.cos(q) * h * 0.4, y0 = p.y - h * 0.05, y1 = p.y - h * (0.75 + 0.15 * Math.sin(T * 3 + i)), z = Math.sin(q) > 0 ? 1 : 0.5;
        ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.6 * k * z); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, y0); ctx.quadraticCurveTo(x + Math.cos(q + 1) * 18, (y0 + y1) / 2, x, y1); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.7 * k * z); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y0); ctx.quadraticCurveTo(x + Math.cos(q + 1) * 18, (y0 + y1) / 2, x, y1); ctx.stroke(); }
      for (let i = 0; i < 12; i++) {
        const u = (T * 0.6 + i / 12) % 1, a = i * 2.4, r = h * 0.42, x = p.x + Math.cos(a + T) * r, y = p.y - h * (0.05 + u * 0.95);
        ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.7 * Math.sin(u * Math.PI) * k); ctx.beginPath(); ctx.arc(x, y, 4.2, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 13, i % 2 ? L.c : L.c2, Math.sin(u * Math.PI) * k);
      }
      ctx.restore();
    }, lights(e, Lt) { if (p._gypFx === e) Lt.add(p.x, p.y - 50, 220, { color: L.c, intensity: 0.6, glow: 0.4 }); } });
  return { until: p._gypStealUntil, steal: b.steal };
}

// ================================================================================================== ult: Rain of Guandao
// REDONE 2026-10-31 (user: "อัลติไม่ผ่านไปทำมาใหม่ ใช้ง้าวของตัวละคร ปักลงมารัวๆทำใสๆเรืองแรงหลายสี"): every blade is a see-through glowing GHOST of
// HER OWN guandao (assets/img/fx/gyp_guandao.png, cut from heroes/guanyinping_0 by assets/src/c_guanyinping/fx/cut_guandao.py), many of
// them raining down fast at a slight angle, each one a different colour (the look's colour cycle), a light trail while falling, a
// flash + crack ring on impact, then stuck glowing in the ground for `stay` s and fading.
// Ult looks = colour cycles (stats.ult.style): a Rainbow (jade, gold, crimson, violet, sky-blue - the default), b Jade sky (jade,
// sky-blue, mint, gold, teal), c Crimson gold (crimson, gold, rose, violet, amber). Every look is multi-colour.
const GUANDAO = 'fx/gyp_guandao', TIP_X = 0.245;   // blade tip x share of the sprite (cut_guandao.py -> gyp_guandao.json)
export const GYP_ULT_COLORS = {
  a: ['#3adf7a', '#ffd23a', '#ff3a5a', '#b45aff', '#4ac8ff'],
  b: ['#3adf9a', '#5ad0ff', '#9affc8', '#ffd86a', '#2ab8b0'],
  c: ['#ff3a4a', '#ffc83a', '#ff6aa8', '#c05aff', '#ff9a2a'],
};
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(v * k).toString(16).padStart(2, '0'); return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255); };

/** One ghost guandao, the blade TIP at (0,0) pointing DOWN: solid dark under-layer, the real art see-through, a colour wash, a
 *  bright additive core + halo. len = drawn length (px), col = this blade's colour, a = alpha, gk = glow strength. */
function drawGhost(ctx, len, col, a, gk) {
  const img = assets.img(GUANDAO); if (!img || !img.width || a <= 0.01) return;
  const sc = len / img.height, o = { raw: true, ax: TIP_X, ay: 0, scale: sc, rot: Math.PI };
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 0, -len * 0.5, len * 0.42, col, 0.4 * a * gk); glow(ctx, 0, -len * 0.16, len * 0.22, col, 0.35 * a * gk);
  ctx.globalCompositeOperation = 'source-over';
  drawSprite(ctx, GUANDAO, 0, 0, Object.assign({}, o, { alpha: 0.8 * a, tint: shade(col, 0.4), tintAlpha: 1, sx: 1.2, sy: 1.03 }));    // solid darker rim (reads on snow)
  drawSprite(ctx, GUANDAO, 0, 0, Object.assign({}, o, { alpha: 0.72 * a, tint: col, tintAlpha: 0.7 }));                                 // her guandao, see-through, washed in the colour
  ctx.globalCompositeOperation = 'lighter';
  drawSprite(ctx, GUANDAO, 0, 0, Object.assign({}, o, { alpha: 0.38 * a * gk, tint: col, tintAlpha: 1 }));                            // coloured glow pass
  drawSprite(ctx, GUANDAO, 0, 0, Object.assign({}, o, { alpha: 0.18 * a * gk, tint: '#ffffff', tintAlpha: 1, sx: 0.45 }));               // bright core
  ctx.restore();
}

function ult(world, p, aim) {
  const b = S(p).ult, COLS = GYP_ULT_COLORS[b.style] || GYP_ULT_COLORS.a, L = GYP_LOOK[(S(p).skill || {}).style] || GYP_LOOK.a;
  let dx = aim && aim.x != null ? aim.x - p.x : (p.facing || 1) * 260, dy = aim && aim.y != null ? aim.y - p.y : 0; const dl = Math.hypot(dx, dy) || 1;
  if (dl > b.reach) { dx *= b.reach / dl; dy *= b.reach / dl; }
  let X = p.x + dx, Y = p.y + dy; if (world.clampPoint) { const c = world.clampPoint(X, Y); if (c) { X = c.x; Y = c.y; } }
  p.facing = dx >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.5; p.casting = Math.max(p.casting || 0, 0.3);
  shout(p, 'rain', 1, 1.6, true);
  sfx(world, 'whoosh', X, { pitch: 0.6, vol: 0.6 }); sfx(world, 'buff', p.x, { pitch: 0.7, vol: 0.4 });
  const run = { blades: 0, hits: 0, bled: 0, hitFoes: new Set(), x: X, y: Y };
  const side = p.facing || 1;
  // blade spots: a golden-angle spread over the ground ellipse, shuffled in time so they land all over the area, rapid fire
  const spots = Array.from({ length: b.blades }, (_, i) => {
    const q = Math.sqrt((i + 0.5) / b.blades) * 0.97, a = i * 2.39996 + 0.4;
    const sx = X + Math.cos(a) * b.r * q, sy = Y + Math.sin(a) * b.r * q * SQ, c = world.clampPoint ? world.clampPoint(sx, sy) : null;
    return { x: c ? c.x : sx, y: c ? c.y : sy, tilt: side * (0.16 + ((i * 0.618) % 1) * 0.14), len: 175 + (i % 4) * 15, col: COLS[i % COLS.length], hit: false, i };
  });
  for (let i = spots.length - 1; i > 0; i--) { const j = (i * 7 + 3) % (i + 1); [spots[i], spots[j]] = [spots[j], spots[i]]; }
  spots.forEach((s, k) => { s.at = b.delay + k * b.gap; });
  const FALL = 0.2, DROP = 560, end = b.delay + (b.blades - 1) * b.gap + FALL + b.stay + 0.45;
  // the aim seal (ground) + the strike logic + cracks under the stuck blades
  spawnEffect(world, { x: X, y: Y, life: end, sortBias: -3, update(e, w) {
    for (const s of spots) {
      if (s.hit || e.t < s.at + FALL) continue;
      s.hit = true; run.blades++;
      for (const t of targetsFor(w, p.team || 'player')) {
        if (!liveA(t) || Math.hypot(t.x - s.x, (t.y - s.y) / SQ) > b.hitR) continue;
        const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'phys', isUlt: true, color: s.col, flash: 0.1, knockback: 10, aoe: true });
        if (dd > 0) { run.hits++; run.hitFoes.add(t); }
        if (!liveA(t)) continue;
        for (let i = 0; i < b.bleedLv; i++) addEffect(t, 'bleed', p);
        run.bled++;
      }
      w.fx.ring(s.x, s.y, 6, b.hitR * 0.9, s.col, 0.35, 7);
      w.particles.burst('spark', s.x, s.y - 12, 12, { colors: ['#ffffff', s.col, s.col], speed: 2.4 });
      if (s.i % 2 === 0) w.particles.burst('dust', s.x, s.y, 5, { r: 20 });
      if (s.i % 3 === 0) { w.shake && w.shake(2.5, 0.08); sfx(w, 'hit', s.x, { pitch: 0.75 + (s.i % 5) * 0.06, vol: 0.4 }); }
    }
  }, ground(e, ctx, w) {
    const k = Math.min(1, e.t * 4, (end - e.t) * 2), T = (w && w.time) || e.t, R = b.r + 46;
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ);
    ctx.fillStyle = rgba(L.d, 0.22 * k); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.d, 0.7 * k); ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 3.5;
    for (let i = 0; i < 10; i++) { const a = -T * 0.7 + i * TAU / 10; ctx.strokeStyle = rgba(COLS[i % COLS.length], 0.85 * k); ctx.beginPath(); ctx.arc(0, 0, R - 4, a, a + TAU / 10 - 0.08); ctx.stroke(); }
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, R); g.addColorStop(0, rgba('#ffffff', 0.22 * k)); g.addColorStop(0.6, rgba(COLS[0], 0.12 * k)); g.addColorStop(1, rgba(COLS[0], 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.restore();
    for (const s of spots) {   // a glowing crack star + an expanding crack ring under every stuck blade
      if (!s.hit) continue; const u = e.t - s.at - FALL, a = Math.min(1, u * 8) * Math.min(1, (end - e.t) * 2);
      ctx.save(); ctx.translate(s.x, s.y); ctx.scale(1, SQ);
      ctx.fillStyle = rgba(shade(s.col, 0.3), 0.5 * a); ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(s.col, 0.9 * a); ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) { const q = i * TAU / 6 + s.i; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(q) * 22, Math.sin(q) * 22); ctx.lineTo(Math.cos(q + 0.25) * 34, Math.sin(q + 0.25) * 34); ctx.stroke(); }
      if (u < 0.35) { const r = 20 + u / 0.35 * 70; ctx.strokeStyle = rgba('#ffffff', (1 - u / 0.35) * 0.9); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); }
      ctx.restore();
    }
  }, lights(e, Lt) { Lt.add(X, Y - 60, b.r * 2.3, { color: COLS[Math.floor(e.t * 6) % COLS.length], intensity: 0.6, glow: 0.4 }); } });
  // each blade: falling hard at a slight angle with a light trail, an impact flash, then stuck (sorted with the units by its ground y)
  for (const s of spots) {
    spawnEffect(world, { x: s.x, y: s.y, life: end, render(e, ctx) {
      const u = e.t - s.at; if (u < 0) return;
      const fall = Math.min(1, u / FALL), out = Math.min(1, (end - e.t) * 2.2), a = Math.min(1, u * 10) * out;
      const f2 = fall * fall, dist = (1 - f2) * DROP, ox = -Math.sin(s.tilt) * dist, oy = -Math.cos(s.tilt) * dist;
      ctx.save(); ctx.translate(s.x + ox, s.y + 10 + oy); ctx.rotate(s.tilt);
      if (fall < 1) {   // a coloured light trail behind the falling blade
        ctx.globalCompositeOperation = 'lighter'; const g = ctx.createLinearGradient(0, -s.len - 260, 0, -s.len * 0.4);
        g.addColorStop(0, rgba(s.col, 0)); g.addColorStop(1, rgba(s.col, 0.95 * a)); ctx.fillStyle = g; ctx.fillRect(-13, -s.len - 260, 26, 260 + s.len * 0.6);
        g.addColorStop(1, rgba('#ffffff', 0.5 * a)); ctx.fillStyle = g; ctx.fillRect(-3, -s.len - 200, 6, 200 + s.len * 0.6);
        ctx.globalCompositeOperation = 'source-over';
      }
      const stuck = u - FALL, pulse = stuck >= 0 ? 0.8 + 0.2 * Math.sin(stuck * 10 + s.i) : 1.15;
      drawGhost(ctx, s.len, s.col, a, pulse);
      ctx.restore();
      if (stuck >= 0 && stuck < 0.16) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const k = 1 - stuck / 0.16; glow(ctx, s.x, s.y - 10, 80 * (0.6 + 0.4 * k), s.col, 0.9 * k); glow(ctx, s.x, s.y - 10, 34, '#ffffff', k); ctx.restore(); }
    } });
  }
  return run;
}

export const ABILITIES_GYP = {
  guanyinping_skill: { cast: skill },
  guanyinping_ult: { cast: ult },
};
