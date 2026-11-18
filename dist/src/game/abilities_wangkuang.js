// WANG KUANG (C105, class spearman, glaive; MyTeam Warlords 2026-10-26). Art = c080_chenwu design #10 (assets/src/c105_wangkuang/install_wk_hero.py).
// User kit: "สกิล พุ่งโจมตีด้วยง้าวไปที่เป้าหมาย แล้วระเบิดควันความกลัว ติดหวาดกลัวเวล 2 / อัลติ ฟันรัวๆ แล้วติด stun 100% 2 วิ ติดหวาดกลัวเวล 3".
//   basic           guanyu_basic (a wide glaive sweep), his own basic stats
//   wangkuang_skill Dread Charge    he dashes `dash` s at the aimed foe (<= reach), cuts it, then a cloud of FEAR SMOKE bursts: every foe
//                                   within `r` takes dmg and gets FEAR +`fearLv` (2) levels (effects.js, stacking)
//   wangkuang_ult   Terror Flurry   `n` rapid glaive cuts on every foe within `r` in front of him over `dur` s; the last cut STUNS `stun` (2) s
//                                   (100%, bosses `bossStun`) and adds FEAR +`fearLv` (3) levels
// Looks (stats.skill.style / stats.ult.style, 3 each): a Dread (violet + crimson)   b Ghost (teal + white)   c Blood Moon (red + black)
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { addEffect } from './effects.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#a04aff', c2: '#ff4a6a', d: '#1a0030' },
  b: { c: '#3affd0', c2: '#e8fff8', d: '#002a2a' },
  c: { c: '#ff2a2a', c2: '#ffb0a0', d: '#1a0000' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function fear(t, p, lv) { for (let i = 0; i < lv; i++) addEffect(t, 'fear', p); }

/** A soft smoky puff at (x, y), radius r, alpha a. */
function puff(ctx, x, y, r, a, L) {
  const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r); g.addColorStop(0, rgba(L.c, 0.4 * a)); g.addColorStop(0.55, rgba(L.d, 0.45 * a)); g.addColorStop(1, rgba(L.d, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
/** A little ghostly skull face (the fear motif) at (x, y), size s, alpha a. */
function skull(ctx, x, y, s, a, L) {
  ctx.fillStyle = rgba(L.c2, 0.8 * a); ctx.beginPath(); ctx.arc(x, y, s, Math.PI, 0); ctx.lineTo(x + s * 0.7, y + s * 0.8); ctx.lineTo(x - s * 0.7, y + s * 0.8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(L.d, 0.9 * a); ctx.beginPath(); ctx.arc(x - s * 0.38, y, s * 0.25, 0, TAU); ctx.arc(x + s * 0.38, y, s * 0.25, 0, TAU); ctx.fill();
}

// ================================================================================================== skill: Dread Charge
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  let dx = aim && aim.x != null ? aim.x - p.x : (p.facing || 1) * b.reach, dy = aim && aim.y != null ? aim.y - p.y : 0; const dl = Math.hypot(dx, dy) || 1;
  const go = Math.min(b.reach, Math.max(0, dl - 60));   // stop just short of the target
  let X = p.x + dx / dl * go, Y = p.y + dy / dl * go; if (world.clampPoint) { const c = world.clampPoint(X, Y); if (c) { X = c.x; Y = c.y; } }
  const X0 = p.x, Y0 = p.y;
  p.facing = dx >= 0 ? 1 : -1; p.poseF = 3; p.poseT = b.dash + 0.3; p.casting = Math.max(p.casting || 0, b.dash);
  floatLabel(world, p, 'DREAD CHARGE', L.c2); shout(p, 'charge', 0.8, 1.4);
  sfx(world, 'dash', X0, { pitch: 0.8, vol: 0.5 });
  const run = { hits: 0, feared: 0, done: false };
  const CX = X + dx / dl * 40, CY = Y + dy / dl * 40;   // the smoke bursts on the target spot
  spawnEffect(world, { x: CX, y: CY, life: b.dash + b.smoke, topLayer: true, update(e, w) {
    if (e.t < b.dash) { if (!gone(p)) { const u = e.t / b.dash; p.x = X0 + (X - X0) * u; p.y = Y0 + (Y - Y0) * u; } return; }
    if (run.done) return;
    run.done = true; if (!gone(p)) { p.x = X; p.y = Y; p.poseF = 3; }
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || Math.hypot(t.x - CX, (t.y - CY) / SQ) > b.r) continue;
      const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'phys', isSkill: true, aoe: true, color: L.c2, flash: 0.12, knockback: 30, kx: dx / dl, ky: dy / dl });
      if (dd > 0) run.hits++;
      if (live(t)) { fear(t, p, b.fearLv); run.feared++; }
      impactFx(w, t.x, hy(t), L.c, 1);
    }
    w.fx.ring(CX, CY, 10, b.r, L.c, 0.5, 10); w.particles.burst('spark', CX, CY - 30, 30, { colors: [WHITE, L.c2, L.c], speed: 2.4 });
    w.shake && w.shake(6, 0.2); sfx(w, 'slash', CX, { pitch: 0.8, vol: 0.6 }); sfx(w, 'curse', CX, { pitch: 0.7, vol: 0.5 });
  }, ground(e, ctx) {   // the dash trail, then a dark smoke stain
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (e.t < b.dash + 0.3) { const k = e.t < b.dash ? 1 : 1 - (e.t - b.dash) / 0.3, u = Math.min(1, e.t / b.dash);
      ctx.strokeStyle = rgba(L.c, 0.7 * k); ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.shadowColor = L.c; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.moveTo(X0, Y0 - 30); ctx.lineTo(X0 + (X - X0) * u, Y0 + (Y - Y0) * u - 30); ctx.stroke(); }
    if (e.t >= b.dash) { const k = Math.max(0, 1 - (e.t - b.dash) / b.smoke); ctx.save(); ctx.translate(CX, CY); ctx.scale(1, SQ);
      const g = ctx.createRadialGradient(0, 0, 10, 0, 0, b.r); g.addColorStop(0, rgba(L.c, 0.4 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill(); ctx.restore(); }
    ctx.restore();
  }, top(e, ctx, w) {   // the fear-smoke cloud swelling up, ghostly skulls rising out of it
    if (e.t < b.dash) return;
    const t2 = e.t - b.dash, k = Math.min(1, t2 * 6) * Math.max(0, Math.min(1, (b.smoke - t2) / 0.8)), sw = Math.min(1, t2 / 0.4), T = (w && w.time) || e.t;
    ctx.save();   // dark smoke (normal blend) with glowing skulls on top
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + T * 0.4, rr = b.r * 0.6 * sw * (0.5 + 0.5 * ((i * 7) % 5) / 4); puff(ctx, CX + Math.cos(a) * rr, CY - 30 + Math.sin(a) * rr * SQ - t2 * 20, b.r * 0.5 * (0.6 + 0.4 * sw), k, L); }
    ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 14;
    for (let i = 0; i < 5; i++) { const u = (t2 * 0.6 + i * 0.2) % 1; skull(ctx, CX + Math.sin(i * 2.1 + T) * b.r * 0.5, CY - 40 - u * 120, 12, Math.sin(u * Math.PI) * k, L); }
    if (t2 < 0.2) glow(ctx, CX, CY - 30, b.r * 0.8, L.c, 0.6 * (1 - t2 / 0.2));
    ctx.restore();
  }, lights(e, Lt) { Lt.add(CX, CY - 40, b.r * 1.6, { color: L.c, intensity: 0.6, glow: 0.5 }); } });
  return run;
}

// ================================================================================================== ult: Terror Flurry
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  const ang = aim && Number.isFinite(aim.angle) ? aim.angle : aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : (p.facing || 1) > 0 ? 0 : Math.PI;
  const ux = Math.cos(ang), uy = Math.sin(ang);
  p.facing = ux >= 0 ? 1 : -1; p.casting = Math.max(p.casting || 0, b.dur);
  floatLabel(world, p, 'TERROR FLURRY', L.c2); shout(p, 'flurry', 1, 1.6, true);
  const run = { cuts: 0, hits: 0, stunned: 0, feared: 0 };
  const cx = () => p.x + ux * b.r * 0.55, cy = () => p.y + uy * b.r * 0.55 * SQ;
  const inZone = (t) => Math.hypot(t.x - cx(), (t.y - cy()) / SQ) <= b.r;
  spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.8, topLayer: true, data: { next: 0, slashes: [] }, update(e, w) {
    if (gone(p)) { e.t = e.life; return; }
    e.x = p.x; e.y = p.y;
    const d = e.data;
    while (run.cuts < b.n && e.t >= d.next) {
      run.cuts++; d.next += b.dur / b.n; const finalCut = run.cuts === b.n;
      p.poseF = run.cuts % 2 ? 3 : 2; p.poseT = 0.12;
      d.slashes.push({ t: e.t, a: (run.cuts * 2.4) % TAU, big: finalCut });
      for (const t of targetsFor(w, p.team || 'player')) {
        if (!liveA(t) || !inZone(t)) continue;
        const dd = dealDamage(w, t, finalCut ? b.finalDmg : b.dmg, { source: p, kind: 'phys', isUlt: true, aoe: true, color: L.c2, flash: 0.06, knockback: finalCut ? 40 : 4, kx: ux, ky: uy });
        if (dd > 0) run.hits++;
        if (finalCut && live(t)) {
          if (t.status) { t.status.stun = Math.max(t.status.stun || 0, t.boss ? b.bossStun : b.stun); run.stunned++; }
          fear(t, p, b.fearLv); run.feared++;
        }
        if (finalCut) impactFx(w, t.x, hy(t), L.c, 1.3);
      }
      sfx(w, 'slash', p.x, { pitch: 1 + (run.cuts % 4) * 0.1, vol: finalCut ? 0.7 : 0.35 });
      if (finalCut) { w.shake && w.shake(10, 0.3); w.hitstop && w.hitstop(0.08); w.fx.flashScreen && w.fx.flashScreen(L.c, 0.15, 0.2); w.fx.ring(cx(), cy(), 10, b.r, L.c2, 0.4, 10); sfx(w, 'curse', p.x, { pitch: 0.6, vol: 0.6 }); }
    }
  }, ground(e, ctx, w) {   // the dread zone in front of him
    const k = Math.min(1, e.t * 6) * Math.max(0, Math.min(1, (e.life - e.t) / 0.5)), T = (w && w.time) || e.t;
    ctx.save(); ctx.translate(cx(), cy()); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, b.r); g.addColorStop(0, rgba(L.c, 0.35 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 3; ctx.setLineDash([16, 10]); ctx.lineDashOffset = T * 60; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }, top(e, ctx) {   // each cut = a glowing slash arc across the zone; the last one a huge cross-slash
    const X = cx(), Y = cy() - 40;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.shadowColor = L.c; ctx.shadowBlur = 22;
    for (const s of e.data.slashes) {
      const age = e.t - s.t, life = s.big ? 0.6 : 0.25; if (age > life) continue;
      const k = 1 - age / life, R = s.big ? b.r * 1.1 : b.r * 0.8;
      for (const a of s.big ? [s.a, s.a + Math.PI / 2] : [s.a]) {
        const x1 = X + Math.cos(a) * R, y1 = Y + Math.sin(a) * R * 0.6, x2 = X - Math.cos(a) * R, y2 = Y - Math.sin(a) * R * 0.6;
        ctx.strokeStyle = rgba(L.c, 0.9 * k); ctx.lineWidth = s.big ? 18 : 9; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(X + Math.sin(a) * 30, Y - Math.cos(a) * 30, x2, y2); ctx.stroke();
        ctx.strokeStyle = rgba(WHITE, 0.95 * k); ctx.lineWidth = s.big ? 5 : 2.5; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(X + Math.sin(a) * 30, Y - Math.cos(a) * 30, x2, y2); ctx.stroke();
      }
      if (s.big) { glow(ctx, X, Y, b.r * 1.2, L.c2, 0.8 * k); for (let i = 0; i < 6; i++) skull(ctx, X + Math.cos(i) * b.r * 0.7, Y - age * 160 + Math.sin(i * 2) * 30, 14, k, L); }
    }
    ctx.restore();
  }, lights(e, Lt) { Lt.add(cx(), cy() - 40, b.r * 1.5, { color: L.c, intensity: 0.7, glow: 0.5 }); } });
  return run;
}

export const ABILITIES_WANGKUANG = {
  wangkuang_skill: { cast: skill },
  wangkuang_ult: { cast: ult },
};
