// HUANGFU SONG (C083, class spearman, spear; MyTeamWarlords 2026-10-27). Art = c083_huangfusong #2 (assets/src/c083_huangfusong/install_hfs_hero.py).
// User kit: "สกิลบัฟ 5 วิ ใช้โล่หนามสะท้อนความเสียหาย 50% และ stun 2 วิ ศัตรูที่ตีมาขณะบัฟ / อัลติ หายตัว เมื่อโจมตีครั้งแรกจะติด Critical 100%
// เพิ่ม Critical+20 12 วิ".
//   basic             guanyu_basic (a wide spear sweep), his own basic stats
//   huangfusong_skill Thorn Shield   for `dur` (5) s a glowing shield of thorns surrounds him: every hit he takes (any kind) is REFLECTED
//                                    `reflect` (50%) back at the attacker, and the attacker is STUNNED `stun` (2) s (once per attacker per
//                                    stun; combat.js _hfs*)
//   huangfusong_ult   Phantom Spear  he VANISHES (the stealth rule - memory feedback-stealth-rule, same flags as Wei Yan / Ling Tong:
//                                    targeted physical + magic attacks miss him, ground AoE magic still hits and REVEALS him) for `dur`
//                                    (12) s; his FIRST hit after vanishing is a sure CRITICAL (combat.js _hfsFirst) and for the whole `dur`
//                                    he has +`crit` (20) Critical (_hfsCrit, stays after a reveal)
// Looks (stats.skill.style / stats.ult.style, 3 each)
//   skill  a  Jade Thorns (green + gold)   b  Bronze Thorns (amber)   c  Frost Thorns (ice blue)
//   ult    a  Shadow Smoke (violet)        b  Ink Ghost (black ink)   c  Blood Mist (crimson)
import { spawnEffect } from './entity.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';

const TAU = Math.PI * 2, WHITE = '#ffffff';
const SKL = { a: { c: '#5aff7a', c2: '#e0ffc8', d: '#1a5a20', gold: '#ffd25a' }, b: { c: '#ffa83a', c2: '#ffe8b0', d: '#5a3008', gold: '#fff0a0' }, c: { c: '#5ad8ff', c2: '#e0f8ff', d: '#0a3a5a', gold: '#ffffff' } };
const ULT = { a: { c: '#9a7aff', mote: '#b8a8ff' }, b: { c: '#3a3040', mote: '#2a2030', ink: true }, c: { c: '#ff3a4a', mote: '#ff7a7a' } };
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function reveal(world, p, quiet) {
  if (!p._wyHide) return;
  p._wyHide = false; p.vanishT = 0; p.untargetable = false;
  if (!quiet) { p._hfsRevealed = (p._hfsRevealed || 0) + 1; floatLabel(world, p, 'REVEALED!', '#ff8a6a'); world.particles.burst('smoke', p.x, p.y - 40, 8, { r: 30 }); }
}

// ================================================================================================== skill: Thorn Shield
function skill(world, p) {
  const b = S(p).skill, L = SKL[b.style] || SKL.a;
  p._hfsThornUntil = world.time + b.dur; p._hfsReflect = b.reflect; p._hfsStun = b.stun;
  const run = p._hfsRun = { reflected: 0, stunned: 0 };
  p.poseF = 2; p.poseT = 0.35;
  floatLabel(world, p, 'THORN SHIELD', L.c2); shout(p, 'thorn', 0.8, 1.4);
  sfx(world, 'shield', p.x, { pitch: 0.8, vol: 0.6 }); world.fx.ring(p.x, p.y, 20, 120, L.c, 0.4, 10);
  world.particles.burst('spark', p.x, p.y - 50, 24, { colors: [L.c2, L.c, L.gold], speed: 2.4 });
  const N = 14;
  spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, update(e) { if (gone(p) || !(p._hfsThornUntil > world.time)) e.t = e.life; e.x = p.x; e.y = p.y; },
    ground(e, ctx, w) {   // a glowing ring of thorny vines on the ground round his feet
      const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5, (p._hfsThornUntil - w.time) * 3); if (k <= 0) return;
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, 0.5); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 14;
      const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 80); g.addColorStop(0, rgba(L.c, 0.25 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 80, 0, TAU); ctx.fill();
      ctx.rotate(T * 0.6); ctx.strokeStyle = rgba(L.c, 0.85 * k); ctx.lineWidth = 3;
      ctx.beginPath(); for (let i = 0; i <= 64; i++) { const a = i * TAU / 64, r = 66 + Math.sin(a * 7) * 5; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.stroke();
      ctx.fillStyle = rgba(L.c2, 0.9 * k);
      for (let i = 0; i < 18; i++) { const a = i * TAU / 18, r = 66; ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.06) * r, Math.sin(a - 0.06) * r); ctx.lineTo(Math.cos(a) * (r + 16), Math.sin(a) * (r + 16)); ctx.lineTo(Math.cos(a + 0.06) * r, Math.sin(a + 0.06) * r); ctx.fill(); }
      ctx.restore();
    }, top(e, ctx, w) {   // the shield: a glowing dome of light with sharp glowing thorns orbiting it, a pulse when it reflects
      const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5, (p._hfsThornUntil - w.time) * 3); if (k <= 0) return;
      const cx = p.x, cy = p.y - p.height * 0.5, R = p.height * 0.78;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(cx, cy, R * 0.55, cx, cy, R); g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(0.88, rgba(L.c, 0.05 * k)); g.addColorStop(1, rgba(L.c, 0.2 * k));
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, R * 0.85, R, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(L.c, 0.55 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, cy, R * 0.85, R, 0, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over'; ctx.shadowColor = L.c; ctx.shadowBlur = 10;   // solid thorns (not additive) so he stays visible inside
      for (let i = 0; i < N; i++) {   // thorns pointing outwards, orbiting
        const a = i * TAU / N + T * 0.9, ox = Math.cos(a) * R * 0.85, oy = Math.sin(a) * R, nx = Math.cos(a), ny = Math.sin(a), tx = -ny, ty = nx, L2 = 18 + 4 * Math.sin(T * 6 + i);
        const front = Math.sin(a) > -0.2 ? 1 : 0.55;
        ctx.fillStyle = rgba(i % 2 ? L.c : L.gold, 0.85 * k * front);
        ctx.beginPath(); ctx.moveTo(cx + ox + tx * 5, cy + oy + ty * 5); ctx.lineTo(cx + ox + nx * L2, cy + oy + ny * L2); ctx.lineTo(cx + ox - tx * 5, cy + oy - ty * 5); ctx.closePath(); ctx.fill();
      }
      if (run.lastFlash !== run.reflected) { run.flashT = w.time; run.lastFlash = run.reflected; }
      const fl = run.flashT ? Math.max(0, 1 - (w.time - run.flashT) / 0.3) : 0;
      ctx.globalCompositeOperation = 'lighter';
      if (fl > 0) { glow(ctx, cx, cy, R * 1.2, L.c2, 0.6 * fl * k); ctx.strokeStyle = rgba(WHITE, 0.9 * fl); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(cx, cy, R * (0.85 + 0.2 * (1 - fl)), R * (1 + 0.2 * (1 - fl)), 0, 0, TAU); ctx.stroke(); }
      for (let i = 0; i < 6; i++) { const q = (T * 0.8 + i / 6) % 1, a = i * 2.1 + T; glow(ctx, cx + Math.cos(a) * R * 0.6, cy + R * 0.6 - q * R * 1.6, 4, L.c2, 0.8 * k * Math.sin(q * Math.PI)); }
      ctx.restore();
    }, lights(e, Lt) { Lt.add(p.x, p.y - 50, 180, { color: L.c, intensity: 0.5, glow: 0.4 }); } });
  return run;
}

// ================================================================================================== ult: Phantom Spear
function ult(world, p) {
  const b = S(p).ult, L = ULT[b.style] || ULT.a;
  p._hfsCrit = b.crit; p._hfsCritUntil = world.time + b.dur; p._hfsFirst = true;
  p._wyHide = true; p.vanishT = b.dur; p.untargetable = true; p._wyReveal = (w) => reveal(w, p);
  for (const e of world.enemies) if (e.target === p) { e.target = null; e.retarget = 0; }
  floatLabel(world, p, `PHANTOM SPEAR  CRIT +${b.crit}`, L.ink ? '#b8a8ff' : L.c); shout(p, 'vanish', 0.9, 1.5, true);
  world.particles.burst('smoke', p.x, p.y - 30, 14, { r: 36 }); world.fx.ring(p.x, p.y, 10, 140, L.mote, 0.3, 6);
  sfx(world, 'dash', p.x, { vol: 0.6, pitch: 0.7 });
  const run = { revealed: false };
  spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, data: run, update(e, w, dt) {
    if (gone(p)) { reveal(w, p, true); e.t = e.life; return; }
    e.x = p.x; e.y = p.y;
    if (p._wyHide) { p.vanishT = Math.max(0.0001, b.dur - e.t); p.untargetable = true; } else run.revealed = true;
    e.after = (e.after || 0) - dt;
    if (p._wyHide && p.moving && !(e.after > 0)) { e.after = 0.1; w.fx.afterimage(`${p.hero.sprite}_1`, p.x, p.y, { h: p.height, flip: p.facing < 0, color: L.mote, dur: 0.3, alpha: 0.14 }); }
  }, end(e, w) { reveal(w, p, true); }, top(e, ctx, w) {
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 4) * Math.min(1, (b.dur - e.t) * 3), cy = p.y - p.height * 0.5, f = p.facing || 1;
    ctx.save(); ctx.globalCompositeOperation = L.ink ? 'source-over' : 'lighter';
    if (p._wyHide) for (let i = 0; i < 8; i++) { const q = (e.t * 0.7 + i / 8) % 1, x = p.x + Math.sin(i * 2.3 + e.t * 2) * 26, y = cy + 36 - q * 84, a = Math.sin(q * Math.PI) * k;
      if (L.ink) { ctx.fillStyle = rgba(L.mote, 0.6 * a); ctx.beginPath(); ctx.ellipse(x, y, 9, 5, 0.6, 0, TAU); ctx.fill(); } else glow(ctx, x, y, 7, L.mote, 0.6 * a); }
    ctx.globalCompositeOperation = 'lighter';
    if (p._hfsFirst) {   // the spear tip glows - the sure Critical waiting for its first hit
      const tx = p.x + f * 46, ty = p.y - p.height * 0.62, pul = 0.75 + 0.25 * Math.sin(T * 10);
      glow(ctx, tx, ty, 26 * pul, L.ink ? '#b8a8ff' : L.c, 0.8 * k); glow(ctx, tx, ty, 9, WHITE, 0.95 * k);
      for (let i = 0; i < 4; i++) { const a = T * 4 + i * TAU / 4; glow(ctx, tx + Math.cos(a) * 18, ty + Math.sin(a) * 10, 3, WHITE, 0.8 * k); }
    }
    if (p._wyHide) glow(ctx, p.x + f * 10, p.y - p.height * 0.7, 8, '#ff3a3a', 0.9 * k);   // glowing eyes in the smoke
    else glow(ctx, p.x, cy, 46, L.mote, 0.16 * k);
    ctx.restore();
  } });
  return run;
}

export const ABILITIES_HUANGFUSONG = {
  huangfusong_skill: { cast: skill },
  huangfusong_ult: { cast: ult },
};
