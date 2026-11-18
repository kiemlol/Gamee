// YAN YAN (C060, class archer, code AC; MyTeam Warlords 2026-10-26). Art = c060_yanyan #6 (assets/src/c060_yanyan/install_yyn_hero.py).
// User kit: "สกิลยิงธนูโซ่ ไปรัดศัตรู 2 ตัวเข้าหากัน ถ้าโดนตัวเดียวจะ stun 2 วิ ถ้าโดน 2 ตัวจะ stun 5 วิทั้งสองตัว อัลติ ยิงธนูแสงสวยงาม รุนแรง 1 เป้าหมาย
// ถ้าเป้าหมาย stun อยู่ความแรงจะ x2".
//   basic          archer_basic (Arrow Shot), his own basic stats
//   yanyan_skill   Binding Chain   a glowing chain arrow flies at the foe nearest the aim (<= range); the chain then lashes the NEXT nearest foe
//                                  within `link` px and drags the two together (meeting in the middle): ONE foe caught = STUN `stun1` (2) s,
//                                  TWO caught = STUN `stun2` (5) s on both (ignores ccResist; bosses `bossStun` s, never dragged); dmg each
//   yanyan_ult     Heaven-Piercing Arrow  a huge glowing arrow of light at the foe nearest the aim (<= reach): `dmg` heavy damage, x `stunMul`
//                                  (2) when that foe is STUNNED right now (the chain combo)
// Looks (stats.skill.style / stats.ult.style, 3 each): a Gold (gold + white)   b Crimson (red + gold)   c Sky (cyan + white)
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx, handPos } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#ffc23a', c2: '#fff8d0' },
  b: { c: '#ff3a3a', c2: '#ffd25a' },
  c: { c: '#3ac8ff', c2: '#e8faff' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function foesOf(world, p) { return targetsFor(world, p.team || 'player').filter(live); }
function stunHard(w, t, s) { if (!t.status) return; t.status.stun = Math.max(t.status.stun || 0, s); if (typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(w); }
function nearestTo(list, x, y, max, from) { let best = null, bd = Infinity; for (const f of list) { if (from && Math.hypot(f.x - from.x, f.y - from.y) > max) continue; const d = Math.hypot(f.x - x, f.y - y); if (d < bd) { bd = d; best = f; } } return best; }
const muzzle = (p, a) => { try { const m = handPos(p, a); return { x: m.x, y: m.y - (m.z || 0) }; } catch (e) { return { x: p.x + Math.cos(a) * 30, y: p.y - 50 }; } };

/** A chain from (x1,y1) to (x2,y2): glowing links. */
function chain(ctx, x1, y1, x2, y2, k, L, T) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, n = Math.max(2, Math.floor(len / 14)), a = Math.atan2(dy, dx);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 14;
  ctx.strokeStyle = rgba(L.c, 0.35 * k); ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  for (let i = 0; i < n; i++) {
    const q = (i + 0.5) / n, x = x1 + dx * q, y = y1 + dy * q + Math.sin(q * Math.PI) * 6 * Math.sin(T * 6);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a + (i % 2 ? Math.PI / 2 : 0) * 0.0);
    ctx.strokeStyle = rgba(i % 2 ? L.c2 : L.c, 0.95 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, 8, i % 2 ? 2.5 : 5, i % 2 ? 0 : 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
/** An arrow at (x, y) pointing along a, length l (screen space), glowing head. */
function arrow(ctx, x, y, a, l, L, big) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = big ? 30 : 16; ctx.lineCap = 'round';
  const g = ctx.createLinearGradient(-l * (big ? 3 : 1.6), 0, 0, 0); g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(1, rgba(L.c, 0.8));
  ctx.strokeStyle = g; ctx.lineWidth = big ? 18 : 6; ctx.beginPath(); ctx.moveTo(-l * (big ? 3 : 1.6), 0); ctx.lineTo(0, 0); ctx.stroke();   // light trail
  ctx.strokeStyle = rgba(L.c2, 1); ctx.lineWidth = big ? 6 : 3; ctx.beginPath(); ctx.moveTo(-l, 0); ctx.lineTo(0, 0); ctx.stroke();
  ctx.fillStyle = rgba(WHITE, 1); ctx.beginPath(); ctx.moveTo(big ? 22 : 10, 0); ctx.lineTo(-4, big ? -10 : -5); ctx.lineTo(-4, big ? 10 : 5); ctx.closePath(); ctx.fill();
  glow(ctx, 0, 0, big ? 60 : 22, L.c2, big ? 0.9 : 0.7);
  ctx.restore();
}

// ================================================================================================== skill: Binding Chain
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  const list = foesOf(world, p).filter((f) => Math.hypot(f.x - p.x, f.y - p.y) <= b.range);
  const t1 = nearestTo(list, aim.x, aim.y);
  const run = { caught: 0, stun: 0, t1, t2: null };
  if (!t1) { floatLabel(world, p, 'NO TARGET', '#aaaaaa'); return run; }
  const t2 = nearestTo(foesOf(world, p).filter((f) => f !== t1), t1.x, t1.y, b.link, t1);
  run.t2 = t2; run.caught = t2 ? 2 : 1;
  const a = Math.atan2(hy(t1) - (p.y - 50), t1.x - p.x);
  p.facing = t1.x >= p.x ? 1 : -1; p.poseF = 3; p.poseT = 0.35; p.casting = Math.max(p.casting || 0, 0.2);
  floatLabel(world, p, 'BINDING CHAIN', L.c2); shout(p, 'chain', 0.8, 1.4);
  sfx(world, 'arrow', p.x, { pitch: 0.8, vol: 0.6 }); sfx(world, 'shield', p.x, { pitch: 1.4, vol: 0.3 });
  const m = muzzle(p, a), fly = Math.max(0.12, Math.hypot(t1.x - m.x, hy(t1) - m.y) / b.speed);
  const A = { f: t1, x0: t1.x, y0: t1.y }, B = t2 ? { f: t2, x0: t2.x, y0: t2.y } : null;
  const midX = B ? (A.x0 + B.x0) / 2 : A.x0, midY = B ? (A.y0 + B.y0) / 2 : A.y0;
  let hit = false;
  spawnEffect(world, { x: p.x, y: p.y, life: fly + b.pull + 1.2, topLayer: true, update(e, w) {
    if (!hit && e.t >= fly) {   // the arrow strikes: damage + stun now, then the chain drags the two together
      hit = true;
      const s = run.caught === 2 ? b.stun2 : b.stun1; run.stun = s;
      for (const o of [A, B]) {
        if (!o || !live(o.f)) continue;
        dealDamage(w, o.f, b.dmg, { source: p, kind: 'phys', isSkill: true, color: L.c2, flash: 0.12 });
        if (live(o.f)) stunHard(w, o.f, o.f.boss ? b.bossStun : s);
        impactFx(w, o.f.x, hy(o.f), L.c, 1.0); floatLabel(w, o.f, `BOUND ${o.f.boss ? b.bossStun : s}s`, L.c2);
      }
      w.particles.burst('spark', A.x0, hy(A.f), 16, { colors: [WHITE, L.c2, L.c], speed: 1.6 });
      sfx(w, 'shield', A.x0, { pitch: 0.8, vol: 0.5 });
    }
    if (hit && B) {   // the drag: both slide toward the middle (bosses stay)
      const u = Math.min(1, (e.t - fly) / b.pull);
      for (const o of [A, B]) {
        if (!live(o.f) || o.f.boss) continue;
        const tx = midX + (o.x0 - midX) * 0.18, ty = midY + (o.y0 - midY) * 0.18;
        o.f.x = o.x0 + (tx - o.x0) * u; o.f.y = o.y0 + (ty - o.y0) * u;
      }
    }
  }, top(e, ctx, w) {
    const T = (w && w.time) || e.t;
    if (!hit) {   // the chain arrow in flight, trailing a chain back to the bow
      const u = Math.min(1, e.t / fly), x = m.x + (t1.x - m.x) * u, y = m.y + (hy(t1) - m.y) * u;
      chain(ctx, m.x, m.y, x, y, 0.8, L, T); arrow(ctx, x, y, a, 26, L, false); return;
    }
    const k = Math.max(0, Math.min(1, (e.life - e.t) / 0.5));
    if (B && live(A.f) && live(B.f)) chain(ctx, A.f.x, hy(A.f), B.f.x, hy(B.f), k, L, T);
    for (const o of [A, B]) {   // glowing chain loops wrapped round each caught foe
      if (!o || !live(o.f)) continue;
      const h = (o.f.height || 80) * (o.f.scaleK || 1);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 14;
      for (let i = 0; i < 3; i++) { const y = o.f.y - h * (0.35 + i * 0.18); ctx.strokeStyle = rgba(i % 2 ? L.c2 : L.c, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(o.f.x, y, h * 0.36, h * 0.1, 0.15 * Math.sin(T * 3 + i), 0, TAU); ctx.stroke(); }
      ctx.restore();
    }
  } });
  return run;
}

// ================================================================================================== ult: Heaven-Piercing Arrow
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  const list = foesOf(world, p).filter((f) => Math.hypot(f.x - p.x, f.y - p.y) <= b.reach);
  const t = nearestTo(list, aim.x, aim.y);
  const run = { tgt: t, dmg: 0, doubled: false };
  if (!t) { floatLabel(world, p, 'NO TARGET', '#aaaaaa'); return run; }
  const a = Math.atan2(hy(t) - (p.y - 50), t.x - p.x);
  p.facing = t.x >= p.x ? 1 : -1; p.poseF = 2; p.poseT = b.charge; p.casting = Math.max(p.casting || 0, b.charge + 0.2);
  floatLabel(world, p, 'HEAVEN-PIERCING ARROW', L.c2); shout(p, 'pierce', 1, 1.8, true);
  sfx(world, 'holy', p.x, { pitch: 0.6, vol: 0.6 });
  const m0 = muzzle(p, a); let fired = false, done = false, fx = 0, fy = 0;
  spawnEffect(world, { x: p.x, y: p.y, life: b.charge + 1.4, topLayer: true, update(e, w) {
    if (gone(p)) { e.t = e.life; return; }
    if (!fired && e.t >= b.charge) { fired = true; sfx(w, 'arrow', p.x, { pitch: 0.5, vol: 0.8 }); w.shake && w.shake(4, 0.15); }
    if (fired && !done) {
      const u = Math.min(1, (e.t - b.charge) / b.flight); fx = m0.x + ((live(t) ? t.x : fx) - m0.x) * u; fy = m0.y + ((live(t) ? hy(t) : fy) - m0.y) * u;
      if (u >= 1) {
        done = true;
        if (live(t)) {
          run.doubled = (t.status && t.status.stun > 0) || false;
          // DOUBLED = the whole hit x stunMul (combat.js opts.outMul): under the MTW formula a skill hit is Damage + dmg, so x2 on dmg alone was only +dmg
          run.dmg = dealDamage(w, t, b.dmg, { source: p, kind: 'phys', isUlt: true, color: L.c2, flash: 0.25, knockback: 70, outMul: run.doubled ? b.stunMul : undefined });
          if (run.doubled) floatLabel(w, t, `x${b.stunMul} STUNNED!`, L.c);
          impactFx(w, t.x, hy(t), L.c, 2); w.fx.ring(t.x, t.y, 10, 160, L.c2, 0.45, 10);
          w.fx.flashScreen && w.fx.flashScreen(L.c2, 0.2, 0.2); w.shake && w.shake(10, 0.35); w.hitstop && w.hitstop(0.08);
          w.particles.burst('spark', t.x, hy(t), 40, { colors: [WHITE, L.c2, L.c], speed: 3 });
          sfx(w, 'explosion', t.x, { pitch: 1.1, vol: 0.6 }); sfx(w, 'holy', t.x, { pitch: 1.4, vol: 0.5 });
        }
      }
    }
  }, top(e, ctx, w) {
    const T = (w && w.time) || e.t;
    if (!fired) {   // charging: light gathers on the bow
      const k = e.t / b.charge, m = muzzle(p, a);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, m.x, m.y, 30 + 70 * k, L.c, 0.6 * k); glow(ctx, m.x, m.y, 14 + 20 * k, L.c2, 0.9 * k);
      for (let i = 0; i < 8; i++) { const q = (T * 2 + i / 8) % 1, aa = i * TAU / 8; ctx.fillStyle = rgba(L.c2, 0.9 * (1 - q)); ctx.beginPath(); ctx.arc(m.x + Math.cos(aa) * 90 * (1 - q), m.y + Math.sin(aa) * 90 * (1 - q), 3, 0, TAU); ctx.fill(); }
      ctx.restore(); return;
    }
    if (!done) { arrow(ctx, fx, fy, a, 60, L, true); return; }
    const t2 = e.t - b.charge - b.flight, k = Math.max(0, 1 - t2 / 0.8);   // a fading light beam along the shot
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.7 * k); ctx.lineWidth = 14 * k + 1; ctx.shadowColor = L.c; ctx.shadowBlur = 30; ctx.beginPath(); ctx.moveTo(m0.x, m0.y); ctx.lineTo(fx, fy); ctx.stroke(); ctx.restore();
  } });
  return run;
}

export const ABILITIES_YANYAN = {
  yanyan_skill: { cast: skill },
  yanyan_ult: { cast: ult },
};
