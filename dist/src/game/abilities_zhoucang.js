// ZHOU CANG (C054, class swordman, code AX / double-bladed axe; MyTeam Warlords 2026-10-26). Art = c054_zhoucang #6 (assets/src/c054_zhoucang/install_zc_hero.py).
// User kit: "สกิลบัฟ เพิ่มพลังโจมตี 25% และเพิ่มเลือด 1% ทุกๆ 2 วิ นาน 10 วิ อัลติกระโดดโจมตีลงพื้น stun 3 วิ สร้างความเสียหายรุนแรง".
//   basic           swordman_basic (a heavy axe cleave), his own basic stats
//   zhoucang_skill  Loyal Guard   for `dur` (10) s: +`atk` (25%) PHYSICAL damage (combat.js _zcAtk) and every `tick` (2) s he heals `heal`
//                                 (1 %) of his max HP; a glowing guardian aura (a ring + rising embers + a crest over his head)
//   zhoucang_ult    Mountain Fall leaps (`leapT` s, `height` px) onto the foe nearest the aim (<= reach) and smashes the ground: `dmg` heavy
//                                 PHYSICAL damage to every foe within `r`, STUN `stun` (3) s (ignores ccResist; bosses `bossStun`), a crater
// Looks (stats.skill.style / stats.ult.style, 3 each): a Jade Guard (green + gold)   b Crimson Oath (red + gold)   c Bronze Mountain (orange + white)
import { spawnEffect } from './entity.js';
import { dealDamage, heal, areaFoe, targetsFor } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { foesNear } from './abilities_bomber_job.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#3ad86a', c2: '#ffe27a', d: '#0a3a1a' },
  b: { c: '#ff3a3a', c2: '#ffd25a', d: '#3a0a0a' },
  c: { c: '#ff9a2a', c2: '#fff4d8', d: '#3a1a0a' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const foesNearA = (w, p, x, y, r) => targetsFor(w, p.team || 'player').filter((o) => liveA(o) && Math.hypot(o.x - x, (o.y - y) * 1.25) <= r);
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function stunHard(w, t, s) { if (!t.status) return; t.status.stun = Math.max(t.status.stun || 0, s); if (typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(w); }

// ================================================================================================== skill: Loyal Guard
function skill(world, p) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a, until = world.time + b.dur;
  p._zcAtk = b.atk; p._zcAtkUntil = until;
  p.poseF = 2; p.poseT = 0.4; p.casting = Math.max(p.casting || 0, 0.2);
  floatLabel(world, p, `ATK +${Math.round(b.atk * 100)}%`, L.c2); shout(p, 'guard', 0.8, 1.4);
  world.fx.ring(p.x, p.y, 10, 120, L.c, 0.45, 8); world.particles.burst('spark', p.x, p.y - 60, 24, { colors: [WHITE, L.c2, L.c], speed: 2 });
  sfx(world, 'buff', p.x, { pitch: 0.8, vol: 0.6 }); sfx(world, 'shield', p.x, { pitch: 0.7, vol: 0.4 });
  const run = { heals: 0, healed: 0 };
  spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.3, sortBias: -2, data: { tick: b.tick }, update(e, w, dt) {
    const d = e.data, last = run.heals >= Math.round(b.dur / b.tick);
    if (gone(p) || (!(p._zcAtkUntil > w.time) && last)) { e.t = Math.max(e.t, e.life - 0.3); return; }
    e.x = p.x; e.y = p.y;
    d.tick -= dt;
    if (d.tick <= 1e-6 && !last) {   // the 5th heal lands right at dur
      d.tick += b.tick; run.heals++;
      const amt = (p.maxHp || 100) * b.heal / 100; run.healed += heal(w, p, amt, p) || 0;
      w.particles.burst('spark', p.x, p.y - 40, 10, { colors: [L.c2, L.c], speed: 1.2 });
    }
    if (Math.random() < dt * 8) w.particles.emit('spark', p.x + (Math.random() - 0.5) * 60, p.y - Math.random() * 20, { n: 1, colors: [L.c2, L.c], speed: 0.4 });
  }, ground(e, ctx, w) {   // the guardian ring on the ground
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5) * Math.max(0, Math.min(1, (e.life - e.t) / 0.4)), R = 70 + 6 * Math.sin(T * 4);
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 18;
    ctx.strokeStyle = rgba(L.c, 0.85 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.rotate(T * 1.5); ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 3; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0, 0, R * 0.78, i * TAU / 4, i * TAU / 4 + 0.9); ctx.stroke(); }
    ctx.restore();
  }, top(e, ctx, w) {   // a glowing aura column + rising light streaks + a shield crest over his head
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5) * Math.max(0, Math.min(1, (e.life - e.t) / 0.4)), h = (p.height || 110) * (p.scaleK || 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, e.x, e.y - h * 0.5, h * 0.9, L.c, 0.32 * k); glow(ctx, e.x, e.y - h * 0.5, h * 0.5, L.c2, 0.18 * k);
    for (let i = 0; i < 6; i++) { const q = (T * 0.8 + i / 6) % 1, x = e.x + Math.sin(i * 2.1) * 34; ctx.strokeStyle = rgba(i % 2 ? L.c2 : L.c, 0.8 * k * Math.sin(q * Math.PI)); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, e.y - q * h * 1.1); ctx.lineTo(x, e.y - q * h * 1.1 - 22); ctx.stroke(); }
    const cy = e.y - h - 26 + Math.sin(T * 3) * 3; ctx.shadowColor = L.c; ctx.shadowBlur = 16; ctx.fillStyle = rgba(L.c, 0.55 * k); ctx.strokeStyle = rgba(L.c2, 0.95 * k); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(e.x, cy - 14); ctx.lineTo(e.x + 12, cy - 8); ctx.lineTo(e.x + 10, cy + 6); ctx.lineTo(e.x, cy + 14); ctx.lineTo(e.x - 10, cy + 6); ctx.lineTo(e.x - 12, cy - 8); ctx.closePath(); ctx.fill(); ctx.stroke();   // shield crest
    ctx.restore();
  } });
  return run;
}

// ================================================================================================== ult: Mountain Fall
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  let tgt = null, best = Infinity;
  for (const f of foesNear(world, p, p.x, p.y, b.reach)) { if (!live(f)) continue; const dd = Math.hypot(f.x - aim.x, f.y - aim.y); if (dd < best) { best = dd; tgt = f; } }
  const sx = p.x, sy = p.y;
  let ex = tgt ? tgt.x : sx + Math.cos(aim.angle || 0) * 200, ey = tgt ? tgt.y : sy + Math.sin(aim.angle || 0) * 120;
  if (world.clampPoint) { const c = world.clampPoint(ex, ey); if (c) { ex = c.x; ey = c.y; } }
  p.facing = ex >= sx ? 1 : -1;
  p.casting = Math.max(p.casting || 0, b.leapT + 0.2); p.poseF = 2; p.poseT = b.leapT;
  p.hopDur = p.hopT = b.leapT; p.hopH = b.height;
  floatLabel(world, p, 'MOUNTAIN FALL', L.c2); shout(p, 'fall', 1, 1.8, true);
  sfx(world, 'dash', sx, { pitch: 0.6, vol: 0.6 });
  const run = { hits: 0, stunned: 0, landed: false };
  spawnEffect(world, { x: ex, y: ey, life: b.leapT + 1.2, topLayer: true, update(e, w) {
    if (gone(p)) { e.t = e.life; return; }
    if (run.landed) return;
    const u = Math.min(1, e.t / b.leapT); p.x = sx + (ex - sx) * u; p.y = sy + (ey - sy) * u; p.invuln = Math.max(p.invuln || 0, 0.1);
    if (u < 1) return;
    run.landed = true; p.poseF = 3; p.poseT = 0.35;
    for (const f of foesNearA(w, p, p.x, p.y, b.r)) {
      const dd = dealDamage(w, f, b.dmg, { source: p, kind: 'phys', isUlt: true, color: L.c2, flash: 0.15, knockback: 40, aoe: true });
      if (dd > 0) run.hits++;
      if (liveA(f)) { stunHard(w, f, f.boss ? b.bossStun : b.stun); run.stunned++; }
      impactFx(w, f.x, hy(f), L.c, 1.4);
    }
    w.fx.ring(p.x, p.y, 10, b.r, L.c2, 0.45, 14); w.fx.ring(p.x, p.y, 10, b.r * 0.6, L.c, 0.35, 8); w.fx.flashScreen && w.fx.flashScreen(L.c2, 0.18, 0.18);
    w.shake && w.shake(14, 0.45); w.hitstop && w.hitstop(0.08);
    w.particles.burst('dust', p.x, p.y, 34, { r: b.r * 0.7 }); w.particles.burst('spark', p.x, p.y - 30, 34, { colors: [WHITE, L.c2, L.c], speed: 2.8 });
    sfx(w, 'explosion', p.x, { pitch: 0.55, vol: 0.8 }); sfx(w, 'hit_heavy', p.x, { pitch: 0.5, vol: 0.7 });
  }, ground(e, ctx, w) {   // the target circle while he flies, then a glowing cracked crater
    const T = (w && w.time) || e.t;
    ctx.save(); ctx.translate(ex, ey); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
    if (!run.landed) { const u = Math.min(1, e.t / b.leapT); ctx.strokeStyle = rgba(L.c, 0.9); ctx.lineWidth = 3; ctx.setLineDash([12, 8]); ctx.beginPath(); ctx.arc(0, 0, b.r * (1.2 - 0.2 * u), 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); return; }
    const t2 = e.t - b.leapT, k = Math.max(0, 1 - t2 / 1.2);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, b.r); g.addColorStop(0, rgba(L.c2, 0.75 * k)); g.addColorStop(0.5, rgba(L.c, 0.4 * k)); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.shadowColor = L.c; ctx.shadowBlur = 18; ctx.strokeStyle = rgba(L.c2, 0.95 * k); ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18); ctx.lineTo(Math.cos(a + 0.15) * b.r * 0.5, Math.sin(a + 0.15) * b.r * 0.5); ctx.lineTo(Math.cos(a - 0.05) * b.r * (0.8 + 0.15 * Math.sin(i * 5)), Math.sin(a - 0.05) * b.r * (0.8 + 0.15 * Math.sin(i * 5))); ctx.stroke(); }   // glowing cracks
    ctx.restore();
  }, top(e, ctx, w) {   // a glowing trail behind him in the air, a light pillar on impact
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (!run.landed) { glow(ctx, p.x, p.y - (p.height || 110) * 0.5 - (p.hopZ || 0), 90, L.c, 0.4); }
    else { const t2 = e.t - b.leapT, k = Math.max(0, 1 - t2 / 0.6); const gr = ctx.createLinearGradient(ex, ey - 260, ex, ey); gr.addColorStop(0, rgba(L.c2, 0)); gr.addColorStop(1, rgba(L.c2, 0.45 * k)); ctx.fillStyle = gr; const pw = 30 * (1 + t2 * 2); ctx.beginPath(); ctx.moveTo(ex - pw * 0.3, ey - 260); ctx.lineTo(ex + pw * 0.3, ey - 260); ctx.lineTo(ex + pw, ey); ctx.lineTo(ex - pw, ey); ctx.closePath(); ctx.fill(); }   // a tapering light beam
    ctx.restore();
  }, lights(e, Lt) { Lt.add(ex, ey - 30, b.r * 1.4, { color: L.c, intensity: 0.7, glow: 0.5 }); } });
  return run;
}

export const ABILITIES_ZHOUCANG = {
  zhoucang_skill: { cast: skill },
  zhoucang_ult: { cast: ult },
};
