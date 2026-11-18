// LI DIAN (C144, class spearman, spear; MyTeam Warlords 2026-10-27). Art = c069_dengai design #2 (assets/src/c144_lidian/install_ld_hero.py).
// User kit: "สกิล บัฟเพิ่มพลังป้องกันกายภาพและเวท 15% heal 1% ทุกๆ 2 วิ 10 วิ / อัลติ แทงทวนไปที่เป้าหมาย 2 ครั้ง แล้วผลักเป้าหมายให้กระเด็นไปด้านหน้าอีก 2 วิ".
//   basic        guanyu_basic (a wide spear sweep), his own basic stats
//   lidian_skill Scholar's Guard  for `dur` (10) s: DEF and M.DEF x(1 + `def`) (15%, combat.js _ldDefUntil / _ldDef) and heals `heal` (1) % max HP
//                                 every `tick` (2) s; a jade bagua shield turning around him
//   lidian_ult   Twin Thrust      locks the foe nearest the aim (<= reach), lunges to it and thrusts TWICE (`dmg` each, `gap` s apart), then the
//                                 second thrust HURLS it straight ahead: it slides `push` px over `pushDur` (2) s, helpless (stunned) the whole way
// Looks (stats.skill.style / stats.ult.style, 3 each): a Jade (green + gold)   b Azure (blue + white)   c Bronze (bronze + cream)
import { spawnEffect } from './entity.js';
import { dealDamage, heal, targetsFor } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#3affa0', c2: '#ffe08a', d: '#003a1a' },
  b: { c: '#4aa8ff', c2: '#e8f6ff', d: '#0a1a4a' },
  c: { c: '#e09a4a', c2: '#fff0c8', d: '#3a2000' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function stunHard(w, t, s) { if (!t.status) return; t.status.stun = Math.max(t.status.stun || 0, s); if (typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(w); }

// ================================================================================================== skill: Scholar's Guard
function skill(world, p) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  p._ldDefUntil = world.time + b.dur; p._ldDef = b.def;
  p.poseF = 2; p.poseT = 0.4; p.casting = Math.max(p.casting || 0, 0.2);
  floatLabel(world, p, `SCHOLAR'S GUARD  DEF/M.DEF +${Math.round(b.def * 100)}%`, L.c2); shout(p, 'guard', 0.8, 1.4);
  world.fx.ring(p.x, p.y, 10, 130, L.c, 0.45, 10); world.particles.burst('spark', p.x, p.y - 60, 24, { colors: [WHITE, L.c2, L.c], speed: 1.8 });
  sfx(world, 'shield', p.x, { pitch: 0.9, vol: 0.55 }); sfx(world, 'blessing', p.x, { pitch: 1, vol: 0.35 });
  const run = { heals: 0, healed: 0 };
  if (p._ldFx && !p._ldFx.dead) p._ldFx.t = p._ldFx.life;
  p._ldFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.3, sortBias: -2, data: { tick: b.tick }, update(e, w, dt) {
    const d = e.data, last = run.heals >= Math.round(b.dur / b.tick);
    if (gone(p) || p._ldFx !== e || (!(p._ldDefUntil > w.time) && last)) { e.t = Math.max(e.t, e.life - 0.3); return; }
    e.x = p.x; e.y = p.y; d.tick -= dt;
    if (d.tick <= 1e-6 && !last) { d.tick += b.tick; run.heals++; run.healed += heal(w, p, (p.maxHp || 100) * b.heal / 100, p) || 0; w.particles.burst('spark', p.x, p.y - 40, 8, { colors: [L.c2, L.c], speed: 1 }); }
  }, ground(e, ctx, w) {   // a turning bagua seal
    if (p._ldFx !== e) return; const k = Math.min(1, e.t * 5) * Math.max(0, Math.min(1, (e.life - e.t) / 0.4)), T = (w && w.time) || e.t;
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
    const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 84); g.addColorStop(0, rgba(L.c, 0.35 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 84, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.c2, 0.85 * k); ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i <= 8; i++) { const a = i * TAU / 8 + T * 0.6; i ? ctx.lineTo(Math.cos(a) * 76, Math.sin(a) * 76) : ctx.moveTo(Math.cos(a) * 76, Math.sin(a) * 76); } ctx.stroke();   // octagon
    ctx.rotate(T * 0.6); ctx.strokeStyle = rgba(L.c, 0.9 * k); ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8, n = 1 + (i % 3); for (let j = 0; j < n; j++) { const r = 52 + j * 7; ctx.beginPath(); ctx.arc(0, 0, r, a - 0.18, a + 0.18); ctx.stroke(); } }   // trigram bars
    ctx.restore();
  }, render(e, ctx, w) {   // a translucent shield dome
    if (p._ldFx !== e) return; const k = Math.min(1, e.t * 5) * Math.max(0, Math.min(1, (e.life - e.t) / 0.4)), T = (w && w.time) || e.t, h = (p.height || 108) * (p.scaleK || 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - h * 0.5, h * 0.95, L.c, 0.3 * k);
    ctx.strokeStyle = rgba(L.c2, 0.5 * k); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(p.x, p.y - h * 0.5, h * 0.5, h * 0.65, 0, 0, TAU); ctx.stroke();
    for (let i = 0; i < 6; i++) { const a = T * 1.5 + i * TAU / 6; glow(ctx, p.x + Math.cos(a) * h * 0.5, p.y - h * 0.5 + Math.sin(a) * h * 0.65, 8, L.c2, 0.8 * k); }
    ctx.restore();
  }, lights(e, Lt) { if (p._ldFx === e) Lt.add(p.x, p.y - 50, 200, { color: L.c, intensity: 0.5, glow: 0.4 }); } });
  return run;
}

// ================================================================================================== ult: Twin Thrust
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  const ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 200, ay = aim && aim.y != null ? aim.y : p.y;
  let tgt = null, best = 1e9;
  for (const t of targetsFor(world, p.team || 'player')) { if (!live(t) || Math.hypot(t.x - p.x, t.y - p.y) > b.reach) continue; const d = Math.hypot(t.x - ax, t.y - ay); if (d < best) { best = d; tgt = t; } }
  const run = { target: tgt, thrusts: 0, hits: 0, pushed: 0 };
  if (!tgt) { floatLabel(world, p, 'NO TARGET', L.c2); p.ultCharge = Math.max(p.ultCharge || 0, 100); return run; }
  let dx = tgt.x - p.x, dy = tgt.y - p.y; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
  const X0 = p.x, Y0 = p.y, ex = tgt.x - dx * 90, ey = tgt.y - dy * 90;
  p.facing = dx >= 0 ? 1 : -1; p.casting = Math.max(p.casting || 0, b.lunge + b.gap * 2); p.invuln = Math.max(p.invuln || 0, b.lunge + b.gap);
  floatLabel(world, p, 'TWIN THRUST', L.c2); shout(p, 'thrust', 1, 1.6, true);
  sfx(world, 'dash', X0, { pitch: 0.9, vol: 0.5 });
  const hit = (w, final) => {
    run.thrusts++; p.poseF = 3; p.poseT = 0.2;
    if (!live(tgt)) return;
    const dd = dealDamage(w, tgt, b.dmg, { source: p, kind: 'phys', isUlt: true, color: L.c2, flash: 0.15, knockback: final ? 0 : 12, kx: dx, ky: dy });
    if (dd > 0) run.hits++;
    impactFx(w, tgt.x, hy(tgt), L.c, final ? 1.5 : 1); w.particles.burst('spark', tgt.x, hy(tgt), 16, { colors: [WHITE, L.c2, L.c], speed: 2.4 });
    sfx(w, 'slash', tgt.x, { pitch: final ? 0.6 : 1, vol: 0.6 }); w.shake && w.shake(final ? 10 : 5, 0.2); if (final) w.hitstop && w.hitstop(0.08);
    if (final && live(tgt)) {   // hurl it forward
      run.pushed = 1; run.px = tgt.x; run.py = tgt.y; run.t0 = w.time;
      if (!tgt.boss) stunHard(w, tgt, b.pushDur); else stunHard(w, tgt, b.bossStun);
    }
  };
  spawnEffect(world, { x: X0, y: Y0, life: b.lunge + b.gap * 2 + b.pushDur + 0.4, topLayer: true, data: { n: 0 }, update(e, w) {
    if (gone(p)) return;
    if (e.t < b.lunge) { const u = e.t / b.lunge, q = u * u * (3 - 2 * u); p.x = X0 + (ex - X0) * q; p.y = Y0 + (ey - Y0) * q; p.poseF = 1; p.poseT = 0.1; return; }
    const d = e.data;
    if (d.n === 0) { d.n = 1; hit(w, false); }
    if (d.n === 1 && e.t >= b.lunge + b.gap) { d.n = 2; hit(w, true); }
    if (run.pushed && live(tgt) && !tgt.boss) {   // the hurled foe slides ahead for pushDur s (fast first, slowing down)
      const u = Math.min(1, (w.time - run.t0) / b.pushDur), q = 1 - (1 - u) * (1 - u);
      let nx = run.px + dx * b.push * q, ny = run.py + dy * b.push * q;
      if (w.clampPoint) { const c = w.clampPoint(nx, ny); if (c) { nx = c.x; ny = c.y; } }
      tgt.x = nx; tgt.y = ny;
      if (u < 1 && Math.random() < 0.5) w.particles.emit('dust', tgt.x, tgt.y, { n: 1 });
    }
  }, top(e, ctx) {   // the two thrust flashes (long glowing spear streaks) + a shockwave cone on the hurl
    const t1 = e.t - b.lunge, t2 = e.t - b.lunge - b.gap;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.shadowColor = L.c; ctx.shadowBlur = 22;
    const h = (p.height || 108) * (p.scaleK || 1), sx = p.x + dx * 40, sy = p.y - h * 0.5 + dy * 20;
    for (const [tt, big] of [[t1, false], [t2, true]]) {
      if (tt < 0 || tt > 0.3) continue; const k = 1 - tt / 0.3, len = (big ? 260 : 190) * (0.6 + 0.4 * Math.min(1, tt / 0.06)), off = big ? 0 : -14;
      ctx.strokeStyle = rgba(L.c, 0.85 * k); ctx.lineWidth = big ? 18 : 12; ctx.beginPath(); ctx.moveTo(sx, sy + off); ctx.lineTo(sx + dx * len, sy + off + dy * len * SQ); ctx.stroke();
      ctx.strokeStyle = rgba(WHITE, 0.95 * k); ctx.lineWidth = big ? 5 : 3; ctx.beginPath(); ctx.moveTo(sx, sy + off); ctx.lineTo(sx + dx * len, sy + off + dy * len * SQ); ctx.stroke();
      glow(ctx, sx + dx * len, sy + off + dy * len * SQ, big ? 70 : 45, L.c2, 0.9 * k);
    }
    if (run.pushed && live(tgt)) {   // a streak trailing the hurled foe
      const u = Math.min(1, (e.t - b.lunge - b.gap) / b.pushDur), k = 1 - u, th = tgt.height || 80;
      ctx.strokeStyle = rgba(L.c2, 0.6 * k); ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(tgt.x - dx * 80, tgt.y - th * 0.5); ctx.lineTo(tgt.x, tgt.y - th * 0.5); ctx.stroke();
    }
    ctx.restore();
  }, lights(e, Lt) { Lt.add(p.x + dx * 80, p.y - 50, 220, { color: L.c, intensity: 0.6, glow: 0.4 }); } });
  return run;
}

export const ABILITIES_LIDIAN = {
  lidian_skill: { cast: skill },
  lidian_ult: { cast: ult },
};
