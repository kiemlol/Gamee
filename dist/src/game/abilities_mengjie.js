// MENG JIE (เบ้งเจียด, C137, class mage, peacock fan; MyTeamWarlords 2026-10-27). Art = c102_mulu #6 (assets/src/c137_mengjie/install_mj_hero.py).
// User kit: "สกิลปล่อยหินกลิ้งใส่ศัตรูแนวลึก ศัตรูโดนจะตัวแบนลงพื้น 2 วิ เดินไม่ได้ / อัลติ ปล่อยหอกไม้ไผ่เป็นหน้ากระดานเรืองแสงพุ่งใส่ศัตรู
// ติดเลือดไหล เลเวล 3". Rock art = King Mulu's skills/mulu_rock_1 + mulu_chunks (assets/src/c102_mulu/cut_fx.py).
//   basic          magefire_basic, his own basic stats
//   mengjie_skill  Rolling Stone   a glowing rune boulder ROLLS `len` px along the ground through the whole depth: every foe it runs over
//                                  (within `width`) takes dmg x intBoost and is FLATTENED - squashed flat on the ground and ROOTED `flat` (2) s
//                                  (cannot walk; bosses `bossFlat`)
//   mengjie_ult    Bamboo Volley   a wide wall of glowing sharpened BAMBOO SPEARS flies `len` px forward across the battle line (`width`):
//                                  every foe it reaches takes dmg x intBoost and BLEEDS up to level `bleedLv` (3)
// Looks (stats.skill.style / stats.ult.style, 3 each): a Jade (green + gold)   b Sunset (orange + red)   c Moon (cyan + white)
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus, targetsFor, areaFoe } from './combat.js';
import { addEffect, effectLvl } from './effects.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { intBoost } from './abilities_guojia.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#6aff5a', c2: '#f0ffb0', tint: '#7aff5a' },
  b: { c: '#ff8a2a', c2: '#ffe0a0', tint: null },
  c: { c: '#5ae0ff', c2: '#e8fbff', tint: '#6ad8ff' },
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function aimDir(p, aim) { const a = aim && Number.isFinite(aim.angle) ? aim.angle : aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : (p.facing || 1) > 0 ? 0 : Math.PI; return [Math.cos(a), Math.sin(a)]; }

// ================================================================================================== skill: Rolling Stone
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a, [ux, uy] = aimDir(p, aim), nx = -uy, ny = ux, X0 = p.x + ux * 40, Y0 = p.y;
  p.facing = ux >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'ROLLING STONE', L.c2); shout(p, 'roll', 0.8, 1.4);
  sfx(world, 'hit_heavy', X0, { pitch: 0.4, vol: 0.6 });
  const run = { hits: 0, flat: [], hit: new Set() };
  const spd = b.len / b.travel, R = b.size / 2;
  spawnEffect(world, { x: X0, y: Y0, life: b.travel + Math.max(b.flat, 0.4) + 0.3, topLayer: true, update(e, w) {
    for (const F of run.flat) {   // flattened foes: pinned in place, squashed
      const f = F.f; if (!live(f)) continue;
      if (w.time < F.until) { f.x = F.x; f.y = F.y; f.syMul = 0.35; f.sxMul = 1.35; } else if (!F.up) { F.up = true; f.syMul = 1; f.sxMul = 1; w.particles.burst('dust', f.x, f.y, 6, { r: 16 }); }
    }
    if (e.t > b.travel) return;
    const d = e.t * spd, cx = X0 + ux * d, cy = Y0 + uy * d * SQ;
    if (Math.random() < 0.5) w.particles.burst('dust', cx, cy, 2, { r: R });
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || run.hit.has(t)) continue;
      if (Math.abs((t.x - cx) * nx + ((t.y - cy) / SQ) * ny) > b.width / 2 || Math.abs((t.x - cx) * ux + ((t.y - cy) / SQ) * uy) > R) continue;
      run.hit.add(t);
      const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'magic', dmgType: 'magic', isSkill: true, knockback: 0, flash: 0.15, color: L.c2, aoe: true });
      if (dd > 0) run.hits++;
      if (!liveA(t)) continue;
      const dur = t.boss ? b.bossFlat : b.flat;
      applyStatus(t, { root: dur, source: p }); if (t.status) t.status.root = Math.max(t.status.root || 0, dur);
      run.flat.push({ f: t, x: t.x, y: t.y, until: w.time + dur, up: false });
      w.fx.number(t.x, t.y - (t.height || 80) * 0.5 - 10, 0, { text: 'FLAT!', color: L.c2 });
      impactFx(w, t.x, t.y - 20, L.c, 1.1); w.shake && w.shake(4, 0.1); sfx(w, 'hit_heavy', t.x, { pitch: 0.7, vol: 0.5 });
    }
  }, ground(e, ctx, w) {   // the glowing groove it carves + a glowing print under each flattened foe
    const d = Math.min(b.len, e.t * spd), k = e.t <= b.travel ? 1 : Math.max(0, 1 - (e.t - b.travel) / 0.6);
    ctx.save(); ctx.translate(X0, Y0); ctx.scale(1, SQ); ctx.rotate(Math.atan2(uy, ux)); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, 0, d, 0); g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(1, rgba(L.c, 0.35 * k)); ctx.fillStyle = g; ctx.fillRect(0, -b.width * 0.3, d, b.width * 0.6);
    ctx.restore();
    for (const F of run.flat) { if (w.time >= F.until) continue; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.7); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(F.x, F.y, 40, 14, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
    if (e.t <= b.travel) { ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(X0 + ux * d, Y0 + uy * d * SQ, R, R * 0.35, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  }, top(e, ctx, w) {   // the boulder rolling (spinning with its travel), glowing runes, dust; swirling stars over the flattened
    const T = (w && w.time) || e.t;
    if (e.t <= b.travel) {
      const d = e.t * spd, cx = X0 + ux * d, cy = Y0 + uy * d * SQ - R * 0.85, rot = d / R * (ux >= 0 ? 1 : -1);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, cx, cy, R * 1.6, L.c, 0.5); ctx.restore();
      const img = assets.img('skills/mulu_rock_1');
      if (img && img.width) { const o = { raw: true, scale: b.size / Math.max(img.width, img.height), ax: 0.5, ay: 0.5, rot }; drawSprite(ctx, 'skills/mulu_rock_1', cx, cy, o); if (L.tint) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; drawSprite(ctx, 'skills/mulu_rock_1', cx, cy, Object.assign({}, o, { alpha: 0.4, tint: L.tint, tintAlpha: 0.9 })); ctx.restore(); } }
      else { ctx.save(); ctx.fillStyle = '#6a5a4a'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill(); ctx.restore(); }
    }
    for (const F of run.flat) {
      if (w.time >= F.until || !live(F.f)) continue;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { const a = T * 5 + i * TAU / 3; glow(ctx, F.x + Math.cos(a) * 22, F.y - 28 + Math.sin(a) * 6, 6, L.c2, 0.9); }
      ctx.restore();
    }
  }, lights(e, Lt) { const d = Math.min(b.len, e.t * spd); Lt.add(X0 + ux * d, Y0 + uy * d * SQ - R, 200, { color: L.c, intensity: e.t <= b.travel ? 0.7 : 0.2, glow: 0.4 }); } });
  return run;
}

// ================================================================================================== ult: Bamboo Volley
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a, [ux, uy] = aimDir(p, aim), nx = -uy, ny = ux, X0 = p.x, Y0 = p.y;
  p.facing = ux >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.5; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'BAMBOO VOLLEY', L.c2); shout(p, 'bamboo', 1, 1.6, true);
  sfx(world, 'whoosh', X0, { pitch: 0.7, vol: 0.8 }); sfx(world, 'arrow', X0, { pitch: 0.6, vol: 0.6 });
  const run = { hits: 0, bleed: new Set(), hit: new Set() };
  const spd = b.len / b.travel, N = b.spears;
  const spears = Array.from({ length: N }, (_, i) => ({ s: (i / (N - 1) - 0.5) * b.width, lag: (i % 3) * 55 + (i * 0.37 % 1) * 20, z: 30 + ((i * 2) % 5) * 22 }));
  spawnEffect(world, { x: X0, y: Y0, life: b.travel + 0.4, topLayer: true, update(e, w) {
    if (e.t > b.travel) return;
    const d = e.t * spd;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || run.hit.has(t)) continue;
      const rx = t.x - X0, ry = (t.y - Y0) / SQ, along = rx * ux + ry * uy, side = Math.abs(rx * nx + ry * ny);
      if (along < 0 || along > d || side > b.width / 2) continue;
      run.hit.add(t);
      const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'phys', dmgType: 'magic', isUlt: true, knockback: 30, flash: 0.15, color: L.c2, aoe: true });
      if (dd > 0) run.hits++;
      if (liveA(t)) { while (effectLvl(t, 'bleed') < b.bleedLv) if (!addEffect(t, 'bleed', p)) break; if (effectLvl(t, 'bleed') >= b.bleedLv) run.bleed.add(t); }
      impactFx(w, t.x, hy(t), L.c, 1.1); w.particles.burst('spark', t.x, hy(t), 12, { colors: [L.c2, L.c, '#ff3a3a'], speed: 2.2 });
    }
  }, top(e, ctx, w) {   // a wall of glowing bamboo spears flying forward, each with a light streak
    const T = (w && w.time) || e.t, d0 = Math.min(b.len, e.t * spd), k = e.t <= b.travel ? Math.min(1, e.t * 8) : Math.max(0, 1 - (e.t - b.travel) / 0.4);
    const ang = Math.atan2(uy * SQ, ux), ordered = spears.slice().sort((A, B) => (A.s * ny) - (B.s * ny));
    for (const sp of ordered) {
      const d = Math.max(0, d0 - sp.lag), x = X0 + ux * d + nx * sp.s, y = Y0 + (uy * d + ny * sp.s) * SQ - sp.z - Math.sin(T * 9 + sp.s) * 3;
      const pulse = 0.75 + 0.25 * Math.sin(T * 7 + sp.s * 0.05);
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(1.7, 1.7);
      ctx.globalCompositeOperation = 'lighter';   // a long soft light trail
      const g = ctx.createLinearGradient(-190, 0, -10, 0); g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(1, rgba(L.c, 0.32 * k)); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-190, 0); ctx.quadraticCurveTo(-90, -9, -10, -5); ctx.lineTo(-10, 5); ctx.quadraticCurveTo(-90, 9, -190, 0); ctx.fill();
      ctx.shadowColor = L.c; ctx.shadowBlur = 14;   // the soft glow round the whole bamboo (a faint halo, not a hard light)
      ctx.fillStyle = rgba(L.c, 0.22 * k * pulse); ctx.beginPath(); ctx.ellipse(-30, 0, 56, 9, 0, 0, TAU); ctx.fill();
      ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = k;
      const sg = ctx.createLinearGradient(0, -5, 0, 5); sg.addColorStop(0, '#c8e88a'); sg.addColorStop(0.45, '#8ab04a'); sg.addColorStop(1, '#5a7a2a');   // the bamboo shaft, rounded
      ctx.fillStyle = sg; ctx.strokeStyle = '#2a3a10'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.rect(-80, -4.5, 68, 9); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#3a5018'; ctx.lineWidth = 2; for (const nxp of [-62, -40, -22]) { ctx.beginPath(); ctx.moveTo(nxp, -4.8); ctx.lineTo(nxp, 4.8); ctx.stroke(); }   // nodes
      ctx.fillStyle = '#4a7a2a'; ctx.beginPath(); ctx.ellipse(-50, -7, 9, 3, -0.5, 0, TAU); ctx.fill();   // a little leaf at a node
      const tg = ctx.createLinearGradient(-12, 0, 18, 0); tg.addColorStop(0, '#d8e8a0'); tg.addColorStop(1, '#f8ffe0');   // the sharpened tip
      ctx.fillStyle = tg; ctx.strokeStyle = '#2a3a10'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-12, -5.5); ctx.lineTo(18, 0); ctx.lineTo(-12, 5.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rgba(L.c2, 0.18 * k * pulse); ctx.beginPath(); ctx.rect(-80, -4.5, 98, 3); ctx.fill();   // a faint glowing sheen along its top
      glow(ctx, 12, 0, 12, L.c2, 0.5 * k * pulse);
      ctx.restore();
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';   // glowing leaves drifting off the volley
    for (let i = 0; i < 16; i++) {
      const s = ((i * 0.618) % 1 - 0.5) * b.width, q = (T * 1.4 + i * 0.13) % 1, d = Math.max(0, d0 - 60 - q * 120);
      const lx = X0 + ux * d + nx * s, ly = Y0 + (uy * d + ny * s) * SQ - 50 - Math.sin(q * Math.PI) * 30;
      glow(ctx, lx, ly, 7, L.c2, 0.6 * k * (1 - q));
      ctx.fillStyle = rgba(L.c, 0.7 * k * (1 - q)); ctx.beginPath(); ctx.ellipse(lx, ly, 5, 2, T * 3 + i, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }, ground(e, ctx) {
    const d = Math.min(b.len, e.t * spd), k = e.t <= b.travel ? 1 : Math.max(0, 1 - (e.t - b.travel) / 0.4);
    ctx.save(); ctx.translate(X0, Y0); ctx.scale(1, SQ); ctx.rotate(Math.atan2(uy, ux)); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, 0, d, 0); g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(1, rgba(L.c, 0.25 * k)); ctx.fillStyle = g; ctx.fillRect(0, -b.width / 2, d, b.width);
    ctx.restore();
  }, lights(e, Lt) { const d = Math.min(b.len, e.t * spd); Lt.add(X0 + ux * d, Y0 + uy * d * SQ - 50, b.width, { color: L.c, intensity: 0.7, glow: 0.5 }); } });
  return run;
}

export const ABILITIES_MENGJIE = {
  mengjie_skill: { cast: skill },
  mengjie_ult: { cast: ult },
};
