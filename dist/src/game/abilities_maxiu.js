// MA XIU (C132, class mage, staff; MyTeamWarlords 2026-10-27). Art = c071_lusu #5 (assets/src/c132_maxiu/install_maxiu_hero.py).
// User kit: "สกิล ลาวาระเบิด พุ่งจากด้านล่างขึ้นบน เป็นวง ศัตรูโดนตัวจะกระเด็นขึ้นบนแล้วตกลงมา stun 2 วิ / อัลติ โจมตีด้วยลำแสงลาวาแบบรุนแรง
// เป้าเดียว ติดไฟไหม้ ทำลำแสงสวยๆ ออร่าเรืองแสง".
//   basic        magefire_basic, his own basic stats
//   maxiu_skill  Lava Ring    a ring of lava geysers (skills/fire_geyser) bursts UP out of the ground at the aim (<= reach, radius `r`):
//                             every foe inside takes dmg x intBoost, is TOSSED into the air (`toss` s, `height` px) and falls back,
//                             STUNNED `stun` (2) s after landing (bosses: not tossed, `bossStun`)
//   maxiu_ult    Magma Lance  a glowing aura flares round him and a thick beam of molten lava streams from his staff into ONE foe
//                             (the one nearest the aim, <= reach) for `dur` s: `ticks` hits of dmg / ticks x intBoost, each adding
//                             burn stacks (`burn` in all) - a severe single-target burn
// Looks (stats.skill.style / stats.ult.style, 3 each): a Sunfire (orange + gold)   b Crimson (red + amber)   c Azure (blue fire)
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus, targetsFor, areaFoe } from './combat.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { intBoost } from './abilities_guojia.js';
import { FIRE_LOOK, burnN, aimAt, fireSprite, embers } from './abilities_chengyu.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5 - (t.z || 0);
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

// ================================================================================================== skill: Lava Ring
function skill(world, p, aim) {
  const b = S(p).skill, L = FIRE_LOOK[b.style] || FIRE_LOOK.a, [X, Y] = aimAt(world, p, aim, b.reach);
  p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'LAVA RING', L.c2); shout(p, 'ring', 0.8, 1.4);
  sfx(world, 'fire', X, { pitch: 0.5, vol: 0.6 });
  const run = { hits: 0, tossed: [], stunned: 0, done: false };
  const N = 10, gey = Array.from({ length: N }, (_, i) => ({ a: i * TAU / N, d: (i % 2) * 0.05 }));
  spawnEffect(world, { x: X, y: Y, life: b.delay + b.toss + 1.6, update(e, w) {
    for (const T of run.tossed) {   // tossed foes fly up and fall back, then the stun starts
      const f = T.f; if (!live(f)) continue;
      const u = (w.time - T.t0) / b.toss;
      if (u < 1) { f.z = Math.sin(u * Math.PI) * b.height; f.x = T.x; f.y = T.y; if (f.status) f.status.stun = Math.max(f.status.stun || 0, 0.1); }
      else if (!T.landed) { T.landed = true; f.z = 0; const st = b.stun; applyStatus(f, { stun: st, source: p }); if (f.status) f.status.stun = Math.max(f.status.stun || 0, st); run.stunned++;
        w.particles.burst('dust', f.x, f.y, 10, { r: 20 }); w.fx.number(f.x, f.y - (f.height || 80) - 10, 0, { text: 'STUN', color: L.c2 }); }
    }
    if (run.done || e.t < b.delay) return;
    run.done = true;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || Math.hypot(t.x - X, (t.y - Y) / SQ) > b.r) continue;
      const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'fire', dmgType: 'magic', isSkill: true, color: L.c2, flash: 0.15, knockback: 0, aoe: true });
      if (dd > 0) run.hits++;
      if (!liveA(t)) continue;
      if (t.boss) { applyStatus(t, { stun: b.bossStun, source: p }); if (t.status) t.status.stun = Math.max(t.status.stun || 0, b.bossStun); run.stunned++; }
      else run.tossed.push({ f: t, x: t.x, y: t.y, t0: w.time, landed: false });
      impactFx(w, t.x, hy(t), L.c, 1.1);
    }
    w.shake && w.shake(10, 0.35); w.fx.ring(X, Y, 10, b.r * 1.15, L.c2, 0.45, 12);
    w.particles.burst('spark', X, Y - 40, 46, { colors: [L.hot, L.c2, L.c], speed: 3.6 });
    sfx(w, 'explosion', X, { pitch: 0.7, vol: 0.7 });
  }, ground(e, ctx, w) {   // a glowing ring cracking open, then a molten ring of lava + embers
    const T = (w && w.time) || e.t, pre = e.t < b.delay, k = pre ? e.t / b.delay : Math.max(0, Math.min(1, (e.life - e.t) / 0.8));
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 18;
    ctx.strokeStyle = rgba(pre ? L.c : L.c2, (pre ? 0.5 : 0.9) * k); ctx.lineWidth = pre ? 4 : 14; ctx.beginPath(); ctx.arc(0, 0, b.r * 0.9, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(L.hot, 0.7 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, b.r * 0.9, 0, TAU); ctx.stroke();
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, b.r); g.addColorStop(0, rgba(L.c, 0.12 * k)); g.addColorStop(0.85, rgba(L.c, 0.3 * k)); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.restore();
    if (!pre) embers(ctx, X, Y, b.r, L, k, T, 20);
  }, top(e, ctx, w) {   // the geysers: a ring of lava columns shooting up, then collapsing in splashes
    const T = (w && w.time) || e.t, t2 = e.t - b.delay; if (t2 < 0 || t2 > 1.2) return;
    const im = assets.img('skills/fire_geyser');
    { const ka = t2 < 0.15 ? t2 / 0.15 : Math.max(0, 1 - (t2 - 0.6) / 0.6);   // a strong aura flaring up out of the whole ring
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const H = 260, gr = ctx.createLinearGradient(0, Y, 0, Y - H); gr.addColorStop(0, rgba(L.c2, 0.45 * ka)); gr.addColorStop(0.5, rgba(L.c, 0.22 * ka)); gr.addColorStop(1, rgba(L.c, 0));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(X, Y - H * 0.45, b.r * 1.05, H * 0.6, 0, 0, TAU); ctx.fill();
      glow(ctx, X, Y - 40, b.r * 1.3, L.c, 0.5 * ka); glow(ctx, X, Y - 20, b.r * 0.7, L.hot, 0.35 * ka);
      for (let i = 0; i < 24; i++) { const q = (t2 * (0.9 + (i % 4) * 0.15) + i * 0.137) % 1, a = i * 2.39996, rr = b.r * (0.2 + 0.8 * ((i * 0.618) % 1));
        glow(ctx, X + Math.cos(a) * rr, Y + Math.sin(a) * rr * SQ - q * 230, 5 + (i % 3) * 2, i % 2 ? L.c2 : L.hot, 0.85 * ka * Math.sin(q * Math.PI)); }
      ctx.restore(); }
    const order = gey.map((g) => ({ ...g, x: X + Math.cos(g.a) * b.r * 0.9, y: Y + Math.sin(g.a) * b.r * 0.9 * SQ })).sort((A, B) => A.y - B.y);
    for (const g of order) {
      const q = Math.max(0, t2 - g.d), up = Math.min(1, q / 0.15), k = q < 0.75 ? 1 : Math.max(0, 1 - (q - 0.75) / 0.4), h = 190 * up * (q < 0.75 ? 1 : 1 - (q - 0.75) * 0.8);
      if (h < 4 || k <= 0) continue;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, g.x, g.y - h * 0.5, 75, L.c, 0.6 * k); glow(ctx, g.x, g.y - h * 0.85, 40, L.hot, 0.5 * k); ctx.restore();
      // CLEAR, GLOWING lava (user 2026-10-28: "ma xiu สกิล ให้ลาวามันเรืองแสงและใสๆลงกว่านี้มากๆ ให้มีออร่าแรงออกมา"): a faint see-through body
      // + strong additive light passes instead of the solid sprite
      if (im && im.width) {
        const o = { raw: true, scale: h / im.height, ax: 0.5, ay: 1 }, tt = L.tint ? { tint: L.tint, tintAlpha: L.tintA || 0.5 } : {};
        drawSprite(ctx, 'skills/fire_geyser', g.x, g.y + 6, Object.assign({ alpha: 0.28 * k }, o, tt));
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        drawSprite(ctx, 'skills/fire_geyser', g.x, g.y + 6, Object.assign({ alpha: 0.6 * k, tint: L.c2, tintAlpha: 0.55 }, o));
        drawSprite(ctx, 'skills/fire_geyser', g.x, g.y + 6, Object.assign({ alpha: (0.2 + 0.15 * Math.sin(T * 9 + g.a * 3)) * k, tint: L.hot, tintAlpha: 0.8 }, o));
        ctx.restore();
      } else {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; const gr = ctx.createLinearGradient(g.x, g.y, g.x, g.y - h); gr.addColorStop(0, rgba(L.hot, 0.9 * k)); gr.addColorStop(0.6, rgba(L.c2, 0.7 * k)); gr.addColorStop(1, rgba(L.c, 0));
        ctx.fillStyle = gr; ctx.fillRect(g.x - 14, g.y - h, 28, h); ctx.restore();
      }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let j = 0; j < 4; j++) { const s = (q * 1.6 + j * 0.25) % 1; glow(ctx, g.x + Math.sin(j * 2.1 + g.a) * 30 * s, g.y - h - 20 * Math.sin(s * Math.PI) + s * s * 60, 4, L.c2, (1 - s) * k); }
      ctx.restore();
    }
  }, lights(e, Lt) { Lt.add(X, Y - 50, b.r * 1.7, { color: L.c, intensity: e.t < b.delay ? 0.3 : 0.95, glow: 0.6 }); } });
  return run;
}

// ================================================================================================== ult: Magma Lance
function ult(world, p, aim) {
  const b = S(p).ult, L = FIRE_LOOK[b.style] || FIRE_LOOK.a;
  const [AX, AY] = aim && aim.x != null ? [aim.x, aim.y] : [p.x + (p.facing || 1) * 300, p.y];
  let tgt = null, best = Infinity;
  for (const t of targetsFor(world, p.team || 'player')) {
    if (!live(t) || Math.hypot(t.x - p.x, t.y - p.y) > b.reach) continue;
    const dd = Math.hypot(t.x - AX, t.y - AY); if (dd < best) { best = dd; tgt = t; }
  }
  p.poseF = 3; p.poseT = b.dur; p.casting = Math.max(p.casting || 0, b.dur * 0.6);
  floatLabel(world, p, 'MAGMA LANCE', L.c2); shout(p, 'lance', 1, 1.6, true);
  sfx(world, 'fire', p.x, { pitch: 0.4, vol: 0.9 });
  const run = { target: tgt, ticks: 0, hits: 0, burned: 0 };
  if (tgt) p.facing = tgt.x >= p.x ? 1 : -1;
  const per = b.dmg / b.ticks, burnPer = b.burn / b.ticks;
  let burnAcc = 0;
  const mz = () => [p.x + (p.facing || 1) * 34, p.y - (p.height || 104) * 0.62];
  spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.4, topLayer: true, data: { tick: 0.05 }, update(e, w, dt) {
    e.x = p.x; e.y = p.y;
    if (!tgt || e.t > b.dur) return;
    const d = e.data; d.tick -= dt; if (d.tick > 0 || run.ticks >= b.ticks) return;
    d.tick += b.dur / b.ticks; run.ticks++;
    if (!live(tgt)) return;
    const dd = dealDamage(w, tgt, per * intBoost(p), { source: p, kind: 'fire', dmgType: 'magic', isUlt: true, color: L.c2, flash: 0.1, knockback: 0 });
    if (dd > 0) run.hits++;
    burnAcc += burnPer; const n = Math.floor(burnAcc + 1e-6); burnAcc -= n; if (live(tgt) && n > 0) run.burned += burnN(tgt, p, n);
    impactFx(w, tgt.x, hy(tgt), L.c, 0.9); w.particles.burst('spark', tgt.x, hy(tgt), 10, { colors: [L.hot, L.c2, L.c], speed: 2.4 });
    if (run.ticks === 1) { w.shake && w.shake(6, b.dur); sfx(w, 'explosion', tgt.x, { pitch: 1.1, vol: 0.5 }); }
  }, ground(e, ctx, w) {   // his aura on the ground: a glowing fire circle under his feet
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5) * Math.max(0, Math.min(1, (e.life - e.t) / 0.4));
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
    const g = ctx.createRadialGradient(0, 0, 6, 0, 0, 90); g.addColorStop(0, rgba(L.c2, 0.45 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 90, 0, TAU); ctx.fill();
    ctx.rotate(T * 1.2); ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 3; ctx.setLineDash([14, 8]); ctx.beginPath(); ctx.arc(0, 0, 70, 0, TAU); ctx.stroke();
    ctx.restore();
    if (tgt && live(tgt)) embers(ctx, tgt.x, tgt.y, 50, L, k, T, 10);
  }, top(e, ctx, w) {   // the aura round him + the lava beam (molten core, glowing sheath, swirling sparks) + the blast on the target
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 6) * Math.max(0, Math.min(1, (e.life - e.t) / 0.4));
    if (k <= 0.01) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const H = p.height || 104; glow(ctx, p.x, p.y - H * 0.45, H * 0.75, L.c, 0.16 * k);   // the aura: a column of flame round his body
    for (let i = 0; i < 10; i++) { const q = (T * 1.1 + i / 10) % 1, a = i * 2.4 + T * 2; glow(ctx, p.x + Math.cos(a) * 34, p.y - q * H * 1.2, 6, L.c2, 0.8 * k * Math.sin(q * Math.PI)); }
    if (tgt && live(tgt) && e.t <= b.dur) {
      const [sx, sy] = mz(), ex = tgt.x, ey = hy(tgt), len = Math.hypot(ex - sx, ey - sy) || 1, ang = Math.atan2(ey - sy, ex - sx);
      ctx.translate(sx, sy); ctx.rotate(ang);
      const wob = 1 + 0.12 * Math.sin(T * 30), W = b.width * wob;
      let g = ctx.createLinearGradient(0, -W, 0, W); g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(0.3, rgba(L.c, 0.55 * k)); g.addColorStop(0.5, rgba(L.c2, 0.9 * k)); g.addColorStop(0.7, rgba(L.c, 0.55 * k)); g.addColorStop(1, rgba(L.c, 0));
      ctx.fillStyle = g; ctx.fillRect(0, -W, len, W * 2);
      g = ctx.createLinearGradient(0, -W * 0.3, 0, W * 0.3); g.addColorStop(0, rgba(L.hot, 0)); g.addColorStop(0.5, rgba(WHITE, 0.95 * k)); g.addColorStop(1, rgba(L.hot, 0));
      ctx.fillStyle = g; ctx.fillRect(0, -W * 0.3, len, W * 0.6);   // the white-hot core
      ctx.strokeStyle = rgba(L.c2, 0.7 * k); ctx.lineWidth = 2.5;   // two molten threads twisting round the beam
      for (const ph of [0, Math.PI]) { ctx.beginPath(); for (let s = 0; s <= 30; s++) { const x = len * s / 30, y = Math.sin(s * 0.7 - T * 18 + ph) * W * 0.75; s ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
      for (let i = 0; i < 12; i++) { const q = (T * 2.2 + i / 12) % 1; glow(ctx, len * q, Math.sin(i * 1.9 + T * 7) * W * 0.9, 5, L.hot, 0.8 * k); }
      ctx.setTransform(ctx.getTransform().a ? ctx.getTransform() : ctx.getTransform());
      ctx.restore(); ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, sx, sy, 36, L.hot, 0.9 * k); glow(ctx, ex, ey, 70 * wob, L.c2, 0.8 * k); glow(ctx, ex, ey, 30, WHITE, 0.9 * k);
    }
    ctx.restore();
  }, lights(e, Lt) { Lt.add(p.x, p.y - 50, 200, { color: L.c, intensity: 0.8, glow: 0.6 }); if (tgt && live(tgt)) Lt.add(tgt.x, tgt.y - 40, 200, { color: L.c, intensity: 0.9, glow: 0.6 }); } });
  return run;
}

export const ABILITIES_MAXIU = {
  maxiu_skill: { cast: skill },
  maxiu_ult: { cast: ult },
};
