// ZHANG LIANG (C089, class archer, code AC; MyTeam Warlords 2026-10-24). Art = design c089_zhangliang #1 (install_zl_hero.py).
// User kit: "สกิล บัฟเพิ่มพลังกายภาพ 15% เพิ่มระยะยิง *2 อัลติ ยิงหมู่เป็นห่าธนูหยินหยาง ทำให้ติดสกิล ใบ้ ไม่สามารถใช้สกิลได้ 6 วิ
// ให้ทำหยินหยางที่พื้นเรืองแสง".
//   zhangliang_basic  Turban Arrow  one arrow (GoldArrow); while the skill is on: range x rangeMul and a glowing arrow
//   zhangliang_skill  General of Men's Aim  for `dur` s +atk PHYSICAL damage (combat.js _zlAtkUntil / _zlAtk) and arrow range x rangeMul
//   zhangliang_ult    Yin-Yang Arrow Rain  (ultTarget) a big glowing YIN-YANG opens on the ground at the aim point (r), then
//                                  `volleys` volleys of arrows rain into it: every foe inside takes dmg per volley and is SILENCED
//                                  (ใบ้) for `silence` s - SILENCE (export silence): monsters cannot use their special moves
//                                  (enemy.js holds cd2 / cd3), heroes cannot cast skill / ult (player.js).
// Looks (stats.skill.style, 3 to pick from; the ult keeps its yin-yang):
//   skill  a  Hawk Eye      gold rings + a glowing eagle-eye sigil over his head, golden arrow trails
//          b  Jade Wind     jade-green wind spirals rising around him, green arrow trails
//          c  Crimson Mark  a red target reticle turning at his feet, red-orange arrow trails
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { rng } from '../core/math.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, handPos, muzzleFx } from './abilities_fx.js';
import { GoldArrow } from './abilities_v10.js';

const TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important); }
const AIM = {
  a: { main: '#ffc030', core: '#ffffff', alt: '#fff0a0' },
  b: { main: '#3ad88a', core: '#f0fff8', alt: '#a8ffd8' },
  c: { main: '#ff4a2a', core: '#fff0e0', alt: '#ffa040' },
};
const PLAIN = { main: '#d8b070', core: '#fff8e0', alt: '#ffe8b0' };
const YY = { main: '#ffd23a', core: '#ffffff', alt: '#fff3a0', dark: '#2a1c40' };
export const aimOn = (w, p) => p._zlAtkUntil > w.time;

/** ใบ้: no special moves / skills for `dur` s + a little crossed-out seal over the head. */
export function silence(w, t, dur) {
  if (!live(t)) return;
  const fresh = !(t._silenceUntil > w.time);
  t._silenceUntil = Math.max(t._silenceUntil || 0, w.time + dur);
  if (!fresh) return;
  w.fx.number(t.x, t.y - (t.height || 80) - 10, 0, { text: 'SILENCE', color: '#e0c8ff' });
  spawnEffect(w, { x: t.x, y: t.y, life: dur + 0.2, update(e) { if (!live(t) || !(t._silenceUntil > w.time)) { e.t = e.life; return; } e.x = t.x; e.y = t.y; },
    top(e, ctx) {
      if (!live(t)) return;
      const x = t.x, y = t.y - (t.height || 80) * (t.scaleK || 1) - 22 + Math.sin(e.t * 4) * 3, a = Math.min(1, e.t * 6);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 26, '#b080ff', 0.5 * a);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = rgba('#2a1c40', 0.85 * a); ctx.beginPath(); ctx.arc(x, y, 12, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba('#e0c8ff', 0.95 * a); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 12, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 6, y - 2); ctx.quadraticCurveTo(x, y + 4, x + 6, y - 2); ctx.stroke();   // a closed mouth
      ctx.strokeStyle = rgba('#ff6a6a', 0.95 * a); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 10, y + 10); ctx.lineTo(x + 10, y - 10); ctx.stroke();
      ctx.restore();
    } });
}

/** The glowing YIN-YANG drawn flat on the ground (r, rotation rot, alpha a). */
function groundYinYang(ctx, x, y, r, rot, a) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); ctx.rotate(rot);
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, r * 1.35, YY.main, 0.55 * a);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(YY.dark, 0.65 * a); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); ctx.arc(0, r / 2, r / 2, Math.PI / 2, -Math.PI / 2, true); ctx.arc(0, -r / 2, r / 2, Math.PI / 2, -Math.PI / 2, false);
  ctx.fillStyle = rgba(YY.main, 0.75 * a); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(YY.alt, 0.3 * a); ctx.fill();
  ctx.fillStyle = rgba(YY.alt, 0.9 * a); ctx.beginPath(); ctx.arc(0, r / 2, r * 0.14, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(YY.dark, 0.8 * a); ctx.beginPath(); ctx.arc(0, -r / 2, r * 0.14, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(YY.alt, 0.9 * a); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, r * 1.02, 0, TAU); ctx.stroke();
  ctx.strokeStyle = rgba(YY.main, 0.55 * a); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r * 1.16, 0, TAU); ctx.stroke();
  for (let i = 0; i < 8; i++) {   // eight trigram ticks around the rim
    const q = i * TAU / 8; ctx.strokeStyle = rgba(YY.core, 0.8 * a); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(Math.cos(q) * r * 1.06, Math.sin(q) * r * 1.06); ctx.lineTo(Math.cos(q) * r * 1.13, Math.sin(q) * r * 1.13); ctx.stroke();
  }
  ctx.restore();
}

export const ABILITIES_ZHANGLIANG = {
  zhangliang_basic: { cast(world, p, aim) {
    const b = S(p).basic, sk = S(p).skill, on = aimOn(world, p), F = on ? AIM[sk.style] || AIM.a : PLAIN;
    const range = b.range * (on ? sk.rangeMul : 1), m = handPos(p, aim.angle);
    const pr = new GoldArrow({ x: m.x, y: m.y, z: m.z, angle: aim.angle, team: 'player', source: p, speed: b.speed, dmg: b.dmg, pierce: 0,
      kind: 'phys', knockback: b.knockback, life: range / b.speed, radius: 10, glow: on ? 120 : 70, color: F.main,
      onHit(w, t, q) { impactFx(w, q.x, q.y - q.z, F.main, on ? 1 : 0.7); if (on) w.particles.burst('spark', q.x, q.y - q.z, 6, { colors: [F.core, F.main, F.alt], speed: 1 }); } });
    pr.fxp = Object.assign({ teal: F.alt }, F); world.add(pr);
    muzzleFx(world, m.x, m.y - m.z, aim.angle, F.main, on ? 1 : 0.6);
    sfx(world, 'arrow', p.x, { vol: 0.6, pitch: 0.95 + Math.random() * 0.1 });
    return pr;
  } },

  zhangliang_skill: { cast(world, p) {
    const b = S(p).skill, style = b.style || 'a', F = AIM[style] || AIM.a, h = p.height || 100;
    p._zlAtk = b.atk; p._zlAtkUntil = world.time + b.dur;
    p.poseF = 2; p.poseT = 0.4;
    floatLabel(world, p, 'GENERAL OF MEN’S AIM', F.alt); shout(p, 'aim', 0.8, 1.5, true);
    world.fx.ring(p.x, p.y, 20, 210, F.main, 0.5, 10);
    world.particles.burst('spark', p.x, p.y - h * 0.6, 20, { colors: [F.core, F.main, F.alt], speed: 1.3 });
    sfx(world, 'buff', p.x, { vol: 0.7, pitch: 1.1 });
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, update(e, w, dt) {
      if (gone(p) || !aimOn(w, p)) { e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      if (Math.random() < dt * 12) w.particles.emit('spark', p.x + (Math.random() - 0.5) * h * 0.6, p.y - Math.random() * h, { n: 1, colors: [F.core, F.main, F.alt] });
    }, ground(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2), t = e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ);
      glow(ctx, 0, 0, 100, F.main, 0.6 * k);
      ctx.strokeStyle = rgba(F.alt, 0.9 * k); ctx.lineWidth = 4;
      if (style === 'c') {   // a turning target reticle
        ctx.rotate(t * 1.5); ctx.beginPath(); ctx.arc(0, 0, 54, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.stroke();
        for (let i = 0; i < 4; i++) { const q = i * TAU / 4; ctx.beginPath(); ctx.moveTo(Math.cos(q) * 36, Math.sin(q) * 36); ctx.lineTo(Math.cos(q) * 70, Math.sin(q) * 70); ctx.stroke(); }
      } else { for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.arc(0, 0, 44 + i * 14, t * 1.4 * (i ? -1 : 1), t * 1.4 * (i ? -1 : 1) + TAU * 0.75); ctx.stroke(); } }
      ctx.restore();
    }, top(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2), t = e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, p.y - h * 0.5, h, F.main, (0.45 + 0.12 * Math.sin(t * 8)) * k);
      if (style === 'b') {   // jade wind spirals
        for (let i = 0; i < 3; i++) {
          ctx.strokeStyle = rgba(i % 2 ? F.alt : F.main, 0.85 * k); ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath();
          for (let s = 0; s <= 14; s++) { const u = s / 14, q = t * 4 + i * TAU / 3 + u * 5, x = p.x + Math.cos(q) * h * 0.4 * (1 - u * 0.3), y = p.y - u * h * 1.2 + Math.sin(q) * 6; ctx[s ? 'lineTo' : 'moveTo'](x, y); }
          ctx.stroke();
        }
      } else if (style === 'a') {   // the eagle-eye sigil over his head
        const y = p.y - h * 1.2 + Math.sin(t * 3) * 3;
        glow(ctx, p.x, y, 30, F.main, 0.8 * k);
        ctx.strokeStyle = rgba(F.core, 0.95 * k); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(p.x - 18, y); ctx.quadraticCurveTo(p.x, y - 14, p.x + 18, y); ctx.quadraticCurveTo(p.x, y + 14, p.x - 18, y); ctx.stroke();
        ctx.fillStyle = rgba(F.alt, 0.95 * k); ctx.beginPath(); ctx.arc(p.x, y, 5, 0, TAU); ctx.fill();
      }
      const m = handPos(p, p.facing > 0 ? 0 : Math.PI); glow(ctx, m.x, m.y - m.z, 30, F.core, 0.7 * k);   // the bow hand glows
      ctx.restore();
    }, lights(e, L) { L.add(p.x, p.y - 50, 230, { color: F.main, intensity: 0.45, glow: 0.3 }); } });
  } },

  zhangliang_ult: { cast(world, p, aim) {
    const b = S(p).ult;
    let cx = aim.x != null ? aim.x : p.x + p.facing * 300, cy = aim.y != null ? aim.y : p.y;
    const dx = cx - p.x, dy = cy - p.y, dl = Math.hypot(dx, dy);
    if (dl > b.reach) { cx = p.x + dx / dl * b.reach; cy = p.y + dy / dl * b.reach; }
    if (world.clampPoint) { const c = world.clampPoint(cx, cy); if (c) { cx = c.x; cy = c.y; } }
    p.casting = Math.max(p.casting || 0, 0.35); p.poseF = 3; p.poseT = 0.5;
    floatLabel(world, p, 'YIN-YANG ARROW RAIN', YY.alt); shout(p, 'rain', 1, 1.8, true);
    const m = handPos(p, -Math.PI / 2 + p.facing * 0.4); muzzleFx(world, m.x, m.y - m.z, -Math.PI / 2, YY.main, 1.4);
    sfx(world, 'arrow', p.x, { pitch: 0.7, vol: 0.9 });
    const end = b.tel + b.volleys * b.gap, run = { volleys: 0, hits: 0, silenced: 0 };
    return spawnEffect(world, { x: cx, y: cy, life: end + 0.9, run, data: { tick: b.tel, falling: [] }, update(e, w, dt) {
      const d = e.data;
      for (const a of d.falling) a.t += dt;
      d.falling = d.falling.filter((a) => a.t < a.T);
      if (e.t < b.tel || run.volleys >= b.volleys) return;
      if (e.t >= d.tick) {
        d.tick += b.gap; run.volleys++;
        for (let i = 0; i < b.arrows; i++) {   // the falling arrows (look only)
          const q = rng.next() * TAU, rr = Math.sqrt(rng.next()) * b.r;
          d.falling.push({ x: cx + Math.cos(q) * rr, y: cy + Math.sin(q) * rr * SQ, t: -rng.next() * 0.12, T: 0.28 });
        }
        for (const t of targetsFor(w, p.team || 'player').filter(liveA)) {
          const R = b.r + (t.r || 0), ex = (t.x - cx) / R, ey = (t.y - cy) / (R * SQ);
          if (ex * ex + ey * ey > 1) continue;
          run.hits++;
          dealDamage(w, t, b.dmg, { source: p, kind: 'phys', isUlt: true, color: YY.main, from: { x: cx, y: cy - 200 }, noNumber: run.volleys > 1 && run.volleys < b.volleys, aoe: true });
          if (!(t._silenceUntil > w.time)) run.silenced++;
          silence(w, t, b.silence);
          impactFx(w, t.x, hy(t), YY.main, 0.6);
        }
        w.fx.light(cx, cy - 30, b.r * 1.5, YY.main, 0.2, 0.8);
        sfx(w, 'arrow', cx, { vol: 0.45, pitch: 1.2 + rng.next() * 0.3 });
        if (run.volleys === b.volleys) { w.shake(6, 0.2); w.fx.ring(cx, cy, 20, b.r * 1.2, YY.main, 0.4, 8); sfx(w, 'hit_heavy', cx, { vol: 0.5, pitch: 0.8 }); }
      }
    }, ground(e, ctx) {
      const a = Math.min(1, e.t / b.tel) * (e.t > end ? Math.max(0, 1 - (e.t - end) / 0.9) : 1);
      if (a > 0) groundYinYang(ctx, cx, cy, b.r * (0.75 + 0.25 * Math.min(1, e.t / b.tel)), e.t * 1.2, a);
    }, top(e, ctx) {
      // the arrow rain: glowing golden arrows streaking down into the yin-yang
      const d = e.data;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (const a of d.falling) {
        if (a.t < 0) continue;
        const u = a.t / a.T, y = a.y - 420 * (1 - u), x = a.x - 60 * (1 - u);
        ctx.strokeStyle = rgba(YY.main, 0.5); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x - 24, y - 120); ctx.lineTo(x, y); ctx.stroke();
        ctx.strokeStyle = rgba(YY.core, 0.95); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 10, y - 50); ctx.lineTo(x, y); ctx.stroke();
        if (u > 0.85) glow(ctx, a.x, a.y, 22, YY.alt, 0.7);
      }
      ctx.restore();
    }, lights(e, L) { if (e.t < end + 0.4) L.add(cx, cy - 20, b.r * 1.6, { color: YY.main, intensity: 0.5, glow: 0.4 }); } });
  } },
};
