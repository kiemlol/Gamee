// WEN CHOU (C037, class spearman, code SP; MyTeam Warlords 2026-10-26). Art = c037_wenchou #7 (assets/src/c037_wenchou/install_wc_hero.py).
// User kit: "สกิล ปาหอกไฟไปที่เป้าหมายเมื่อโดนจะติดไฟไหม้และ stun3 วิ อัลติ เมื่อตายจะเกิดใหม่ได้ 1 ครั้ง เมื่อตอนเกิดใหม่ศัตรูที่อยู่รอบๆจะติด
// หวาดกลัวระดับ 5 ทำแสงตอนเกิดมีออร่าระเบิดสีม่วงดำ สวยๆเรืองแสง".
//   basic          guanyu_basic (spear sweep), his own basic stats
//   wenchou_skill  Blazing Javelin   a flaming spear hurled at the foe nearest the aim (<= reach, flight `speed`): dmg + BURN (+1 level)
//                                    + STUN `stun` s (ccResist applies)
//   wenchou_ult    Return from the Underworld  arms a death mark for `dur` s: the next blow that would take him down instead lets him
//                                    RISE again (once): back at `heal` of max HP, `invuln` s untouchable, and a purple-black aura blast -
//                                    every foe within r gets FEAR raised to level `fearLv` (5) and is terrified `terror` s (bosses stagger)
//                                    (combat.js handleZeroHp -> p._reviveOnce)
// Looks (stats.skill.style / stats.ult.style, 5 each): skill = the fire colour; ult = the aura burst shape
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, applyStatus } from './combat.js';
import { addEffect, effectLvl, clearEffects } from './effects.js';
import { glow, rgba, starPath } from '../core/render.js';
import { sfx, floatLabel, impactFx, handPos } from './abilities_fx.js';
import { terrify } from './abilities_v10.js';
import { foesNear } from './abilities_bomber_job.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const FIRE = { a: { c: '#ff5a1a', c2: '#ffc23a' }, b: { c: '#ff2a2a', c2: '#ff9a5a' }, c: { c: '#3a8aff', c2: '#c8f0ff' }, d: { c: '#ffb000', c2: '#fff4a0' }, e: { c: '#a03aff', c2: '#ff8a3a' } };
const DARK = { a: { c: '#a03aff', c2: '#e0c8ff', d: '#1a0628' }, b: { c: '#ff2a6a', c2: '#ffc8e0', d: '#280614' }, c: { c: '#6a3aff', c2: '#c8d8ff', d: '#0a0628' }, d: { c: '#c03aff', c2: '#2ad88a', d: '#140a1a' }, e: { c: '#8a2aff', c2: '#ffd25a', d: '#14060a' } };
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

// ================================================================================================== skill: Blazing Javelin
function skill(world, p, aim) {
  const b = S(p).skill, L = FIRE[b.style] || FIRE.a;
  let tgt = null, best = Infinity;
  for (const f of targetsFor(world, p.team || 'player')) { if (!live(f) || Math.hypot(f.x - p.x, f.y - p.y) > b.reach) continue; const d = Math.hypot(f.x - aim.x, f.y - aim.y); if (d < best) { best = d; tgt = f; } }
  const run = { tgt, hit: false };
  if (!tgt) { floatLabel(world, p, 'NO TARGET', '#aaaaaa'); return run; }
  p.facing = tgt.x >= p.x ? 1 : -1; p.poseF = 3; p.poseT = 0.35; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'BLAZING JAVELIN', L.c2); shout(p, 'javelin', 0.7, 1.4);
  const a0 = Math.atan2(hy(tgt) - p.y, tgt.x - p.x), m = handPos(p, a0), sx = m.x, sy = m.y - m.z;
  const fly = Math.max(0.15, Math.hypot(tgt.x - sx, hy(tgt) - sy) / b.speed), tr = [];
  sfx(world, 'fire', p.x, { pitch: 1.1, vol: 0.55 }); sfx(world, 'dash', p.x, { pitch: 1.2, vol: 0.4 });
  spawnEffect(world, { x: sx, y: sy, life: fly, topLayer: true, data: { x: sx, y: sy, a: a0 }, update(e) {
    const D = e.data, u = Math.min(1, e.t / fly), tx = live(tgt) ? tgt.x : D.tx || tgt.x, ty = live(tgt) ? hy(tgt) : D.ty || hy(tgt);
    D.tx = tx; D.ty = ty; const nx = sx + (tx - sx) * u, ny = sy + (ty - sy) * u - Math.sin(u * Math.PI) * 30;
    D.a = Math.atan2(ny - D.y, nx - D.x) || D.a; D.x = nx; D.y = ny; tr.push([nx, ny]); if (tr.length > 12) tr.shift();
  }, end(e, w) {
    if (!live(tgt)) return;
    dealDamage(w, tgt, b.dmg, { source: p, kind: 'fire', isSkill: true, color: L.c, flash: 0.1, knockback: 40 });
    if (live(tgt)) { applyStatus(tgt, { burn: { dps: 0, dur: 0 }, stun: b.stun, source: p }); if (typeof tgt.interrupt === 'function' && tgt.kind !== 'player') tgt.interrupt(w); floatLabel(w, tgt, `BURN + STUN ${b.stun}s`, L.c2); }
    run.hit = true; impactFx(w, tgt.x, hy(tgt), L.c, 1.6);
    w.particles.burst('fire', tgt.x, hy(tgt), 18, { r: 30 }); w.particles.burst('spark', tgt.x, hy(tgt), 16, { colors: [WHITE, L.c2, L.c], speed: 2 });
    w.fx.ring(tgt.x, tgt.y, 10, 110, L.c, 0.35, 6); w.shake(5, 0.15); w.hitstop(0.04); sfx(w, 'explosion', tgt.x, { pitch: 1.4, vol: 0.5 });
  }, top(e, ctx) {   // the flaming spear
    const D = e.data, ca = Math.cos(D.a), sa = Math.sin(D.a);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
    tr.forEach(([x, y], j) => glow(ctx, x, y, 12 + 26 * j / tr.length, j % 2 ? L.c : L.c2, 0.5 * (j + 1) / tr.length));
    ctx.restore();
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(D.x - ca * 70, D.y - sa * 70); ctx.lineTo(D.x, D.y); ctx.stroke();
    ctx.strokeStyle = '#5a3a2a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(D.x - ca * 70, D.y - sa * 70); ctx.lineTo(D.x, D.y); ctx.stroke();
    ctx.fillStyle = '#e8eef8'; ctx.beginPath(); ctx.moveTo(D.x + ca * 18, D.y + sa * 18); ctx.lineTo(D.x - sa * 7, D.y + ca * 7); ctx.lineTo(D.x + sa * 7, D.y - ca * 7); ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, D.x, D.y, 34, L.c, 0.9); glow(ctx, D.x, D.y, 14, WHITE, 0.8);
    ctx.restore();
  } });
  return run;
}

// ================================================================================================== ult: Return from the Underworld
function rise(world, p, b, L) {
  p._reviveOnce = null; p._wcMarkUntil = 0;
  p.hp = Math.max(1, Math.round((p.maxHp || 100) * b.heal)); p.invuln = Math.max(p.invuln || 0, b.invuln);
  if (p.status) { p.status.burn.t = 0; p.status.stun = 0; p.status.freeze = 0; p.status.root = 0; }
  clearEffects(p);
  const feared = [];
  for (const f of foesNear(world, p, p.x, p.y, b.r)) {
    while (effectLvl(f, 'fear') < b.fearLv) if (!addEffect(f, 'fear', p)) break;
    terrify(world, f, { terror: b.terror, bossStagger: b.bossStagger }, p); feared.push(f);
  }
  p._wcRisen = (p._wcRisen || 0) + 1; p._wcFeared = feared;
  floatLabel(world, p, 'RISEN!', L.c2); shout(p, 'risen', 1, 2, true);
  world.fx.flashScreen(L.d, 0.45, 0.4); world.shake(10, 0.4); world.hitstop(0.08);
  world.fx.ring(p.x, p.y, 10, b.r, L.c, 0.5, 14); world.fx.ring(p.x, p.y, 10, b.r * 0.6, L.c2, 0.4, 8); world.fx.light(p.x, p.y - 50, b.r * 2, L.c, 0.8, 1.2);
  world.particles.burst('shadow', p.x, p.y - 40, 30, { r: 60 }); world.particles.burst('spark', p.x, p.y - 50, 30, { colors: [WHITE, L.c2, L.c], speed: 2.4 });
  sfx(world, 'curse', p.x, { pitch: 0.6, vol: 0.7 }); sfx(world, 'boss_roar', p.x, { pitch: 0.8, vol: 0.5 }); sfx(world, 'explosion', p.x, { pitch: 0.7, vol: 0.5 });
  const X = p.x, Y = p.y, h = p.height || 108;
  spawnEffect(world, { x: X, y: Y, life: 1.4, topLayer: true, ground(e, ctx) {   // a dark crater of violet light
    const u = Math.min(1, e.t / 0.3), A = Math.min(1, (e.life - e.t) * 1.5);
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, b.r * u); g.addColorStop(0, rgba(L.d, 0.85 * A)); g.addColorStop(0.7, rgba(L.d, 0.5 * A)); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r * u, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c); ctx.strokeStyle = rgba(L.c, 0.9 * A); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, b.r * u, 0, TAU); ctx.stroke();
    for (let i = 0; i < 10; i++) { const q = i * TAU / 10 + e.t; ctx.strokeStyle = rgba(L.c2, 0.6 * A); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(Math.cos(q) * 30, Math.sin(q) * 30); ctx.lineTo(Math.cos(q) * b.r * u * 0.95, Math.sin(q) * b.r * u * 0.95); ctx.stroke(); }
    ctx.restore();
  }, top(e, ctx) {   // a pillar of dark-violet light and black smoke rising round him
    const u = e.t / 1.4, A = 1 - u, H = h * 2.6 * Math.min(1, e.t * 4);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
    const g = ctx.createLinearGradient(X, Y, X, Y - H); g.addColorStop(0, rgba(L.c2, 0.9 * A)); g.addColorStop(0.4, rgba(L.c, 0.6 * A)); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(X, Y - H * 0.5, 50 * (1 - u * 0.4), H * 0.5, 0, 0, TAU); ctx.fill();
    glow(ctx, X, Y - h * 0.5, h * 1.2, L.c, 0.7 * A); ctx.fillStyle = rgba(L.c2, 0.9 * A); starPath(ctx, X, Y - h * 0.5, 40 + 60 * u, 0.35, 8, u * 3); ctx.fill();
    ctx.restore();
    ctx.save();
    for (let i = 0; i < 12; i++) { const q = i * TAU / 12, d = 30 + b.r * 0.7 * u, x = X + Math.cos(q) * d, y = Y - 30 + Math.sin(q) * d * 0.4 - u * 40; ctx.fillStyle = rgba(L.d, 0.7 * A); ctx.beginPath(); ctx.arc(x, y, 18 * (1 - u * 0.5), 0, TAU); ctx.fill(); }
    ctx.restore();
  } });
  return true;
}
function ult(world, p) {
  const b = S(p).ult, L = DARK[b.style] || DARK.a;
  // ONCE PER FIGHT (user 2026-10-30: "wen chou ทำไมสกิลตายได้หลายรอบใน pvp ต้องตายแค่ครั้งเดียว"): after he has risen once in this fight
  // a new mark no longer brings him back (the cast still marks / shows, so the button is not wasted silently)
  p._wcMarkUntil = world.time + b.dur;
  p._reviveOnce = (w) => (p._wcMarkUntil > w.time && !(p._wcRisen > 0) ? rise(w, p, b, L) : false);
  if (p._wcRisen > 0) floatLabel(world, p, 'NO SECOND RISE', '#c8a0ff');
  floatLabel(world, p, 'DEATH MARK', L.c2); shout(p, 'mark', 1, 1.6, true);
  world.fx.ring(p.x, p.y, 10, 140, L.c, 0.4, 8); world.particles.burst('shadow', p.x, p.y - 40, 14, { r: 40 });
  sfx(world, 'curse', p.x, { pitch: 1.0, vol: 0.45 });
  if (p._wcFx && !p._wcFx.dead) p._wcFx.t = p._wcFx.life;
  p._wcFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, sortBias: -2, update(e, w) { if (gone(p) || p._wcFx !== e || !(p._wcMarkUntil > w.time)) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
    ground(e, ctx, w) {   // a slowly turning dark seal under him while the mark is armed
      if (p._wcFx !== e) return; const k = Math.min(1, e.t * 4), T = (w && w.time) || e.t;
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
      ctx.strokeStyle = rgba(L.c, 0.7 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 58, 0, TAU); ctx.stroke();
      ctx.rotate(-T * 0.8); ctx.fillStyle = rgba(L.c, 0.35 * k); starPath(ctx, 0, 0, 44, 0.45, 5, 0); ctx.fill();
      ctx.restore();
    }, render(e, ctx, w) {   // dark wisps curling up round him
      if (p._wcFx !== e) return; const k = Math.min(1, e.t * 4), T = (w && w.time) || e.t, h = p.height || 108;
      ctx.save();
      for (let i = 0; i < 6; i++) { const q = (T * 0.6 + i / 6) % 1; ctx.fillStyle = rgba(L.d, 0.5 * k * Math.sin(q * Math.PI)); ctx.beginPath(); ctx.ellipse(p.x + Math.sin(i * 2.3 + T * 2) * h * 0.35, p.y - q * h * 1.1, 10, 16, 0, 0, TAU); ctx.fill(); }
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - h * 0.5, h * 0.7, L.c, 0.18 * k);
      ctx.restore();
    } });
}

export const ABILITIES_WENCHOU = {
  wenchou_skill: { cast: skill },
  wenchou_ult: { cast: ult },
};
