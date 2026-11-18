// YUAN TAN (C115, class archer, code AC; MyTeam Warlords 2026-10-25). Art = c014_xiahouyuan #7 (assets/src/c115_yuantan/install_yt_hero.py).
// User kit: "มีสกิล ยิงธนูน้ำแข็งใส่ 1 เป้าหมาย ติดแช่แข็ง 3 วิ อัลติ ยิงสกิลธนูน้ำแข็งลงพื้น สกิลหมู่ มีโอกาสแช่แข็ง 30% ออกแบบให้เรืองแสง สวยๆ".
//   basic           archer_basic (Arrow Shot), his own basic stats
//   yuantan_skill   Frost Arrow     one glowing ice arrow at the foe nearest the aim point (<= reach), it flies after that foe: dmg (x the
//                                   hero page Damage like a basic hit) + FROZEN `freeze` s (dealDamage opts.freeze: a landed hit only,
//                                   ccResist / CC immunity apply)
//   yuantan_ult     Blizzard Volley (ultTarget) like Huang Zhong's arrow rain: a frost circle (r) at the aim point (<= reach), `count`
//                                   ice arrows fall in it over `dur` s; each hits the foes within hitR for dmg; every foe hit rolls ONCE
//                                   per cast: `chance` (30%) to be FROZEN `freeze` s
// Looks (user: "ทำสกิลมา 3 แบบ"): stats.skill.style / stats.ult.style
//   skill  a  Crystal Lance   a cyan crystal arrow with a snowflake trail, an ice burst on the hit
//          b  Frost Comet     a big pale-blue comet arrow with cold mist
//          c  Glacier Spike   a white-blue arrow; ice spikes burst up round the foe it hits
// User picks (2026-10-25): skill look c, ult look b; icons skill = option 3, ult = option 2 (spares in assets/NPCSK).
//   ult    a  Blizzard        frost circle with a snowflake sigil, snow swirling, glowing ice arrows
//          b  Ice Spikes      each arrow bursts into a spray of ice spikes, a frozen ring
//          c  Aurora Rain     cyan-violet aurora streaks fall into a shimmering circle
import { spawnEffect } from './entity.js';
import { hitCircle, applyStatus } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5;
const ICE = '#7fe8ff', CYAN = '#3ad0ff', PALE = '#d8f6ff', DEEP = '#1a6ad0', AURORA = '#b48aff';
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function neon(ctx, c = CYAN) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
function foesOf(world, p) { return (p.team && p.team !== 'player' ? world.players.filter((q) => q.team !== p.team) : world.enemies).filter(live); }
/** A small six-point snowflake. */
function flake(ctx, x, y, r, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) { const q = rot + i * TAU / 6; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r); }
  ctx.stroke();
}
/** Ice spikes bursting up round (x, y). */
function spikes(w, x, y, n, h, col = ICE) {
  spawnEffect(w, { x, y, life: 0.7, render(e, ctx) {
    const k = Math.min(1, e.t / 0.12), al = 1 - Math.max(0, (e.t - 0.35) / 0.35);
    ctx.save(); neon(ctx, col);
    for (let i = 0; i < n; i++) {
      const q = i * TAU / n + 0.3, bx = x + Math.cos(q) * 34, by = y + Math.sin(q) * 16, hh = h * (0.6 + 0.4 * ((i * 7) % 5) / 4) * k;
      ctx.fillStyle = rgba(i % 2 ? PALE : col, 0.85 * al); ctx.beginPath(); ctx.moveTo(bx - 9, by); ctx.lineTo(bx + Math.cos(q) * 10, by - hh); ctx.lineTo(bx + 9, by); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  } });
}

// ---------------------------------------------------------------- Frost Arrow (looks a / b / c)
class FrostArrow extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, a = Math.atan2(this.vy, this.vx), ca = Math.cos(a), sa = Math.sin(a), T = this.age;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
    if (this.look === 'b') {   // Frost Comet
      this._trail((tx, ty, k) => { glow(ctx, tx, ty - this.z, 30 * k + 8, PALE, 0.3 * k); });
      glow(ctx, x, y, 60, CYAN, 0.75); glow(ctx, x, y, 20, '#ffffff', 1);
    } else if (this.look === 'c') {   // Glacier Spike
      this._trail((tx, ty, k) => { glow(ctx, tx, ty - this.z, 12 * k + 4, ICE, 0.45 * k); });
      ctx.strokeStyle = rgba(PALE, 0.9); ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x - ca * 90, y - sa * 90); ctx.lineTo(x, y); ctx.stroke();
      glow(ctx, x, y, 40, ICE, 0.75);
    } else {   // a: Crystal Lance with a snowflake trail
      this._trail((tx, ty, k, i) => { if (i % 3 === 0) { ctx.strokeStyle = rgba(PALE, 0.8 * k); ctx.lineWidth = 2; flake(ctx, tx, ty - this.z, 6 + 4 * k, T * 6 + i); } glow(ctx, tx, ty - this.z, 10 * k + 3, CYAN, 0.35 * k); });
      glow(ctx, x, y, 44, CYAN, 0.8);
    }
    glow(ctx, x, y, 12, '#ffffff', 1);
    // the crystal arrow: a long faceted ice head and a pale shaft
    ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 14;
    ctx.strokeStyle = PALE; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(x - ca * 44, y - sa * 44); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = ICE; ctx.beginPath(); ctx.moveTo(x + ca * 22, y + sa * 22); ctx.lineTo(x - sa * 8, y + ca * 8); ctx.lineTo(x - ca * 4, y - sa * 4); ctx.lineTo(x + sa * 8, y - ca * 8); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
function frostHit(w, t, look) {
  impactFx(w, t.x, hy(t), PALE, 1.1);
  w.fx.ring(t.x, t.y, 10, 110, ICE, 0.35, 7);
  w.fx.light(t.x, hy(t), 240, CYAN, 0.4, 0.9);
  w.particles.burst('spark', t.x, hy(t), 14, { colors: ['#ffffff', PALE, ICE], speed: 1.4 });
  if (look === 'c') spikes(w, t.x, t.y, 8, 70);
  else if (look === 'b') w.particles.burst('holy', t.x, hy(t), 8, { r: 26, colors: ['#ffffff', PALE, CYAN] });
}

// ---------------------------------------------------------------- Blizzard Volley looks
const RAIN = {
  a: {   // Blizzard
    circle(ctx, x, y, R, a, T) {
      ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); neon(ctx);
      glow(ctx, 0, 0, R * 1.1, CYAN, 0.35 * a);
      ctx.strokeStyle = rgba(ICE, 0.9 * a); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(PALE, 0.75 * a); ctx.lineWidth = 4; flake(ctx, 0, 0, R * 0.7, T * 0.3);
      for (let i = 0; i < 10; i++) { const q = T * 1.2 + i * TAU / 10, rr = R * (0.4 + 0.5 * ((i * 3) % 5) / 4); glow(ctx, Math.cos(q) * rr, Math.sin(q) * rr, 10, '#ffffff', 0.6 * a); }
      ctx.restore();
    },
    arrow(ctx, x, y, k, s) {
      const top = y - 620 * (1 - k);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
      ctx.strokeStyle = rgba(ICE, 0.8); ctx.lineWidth = 5 * s; ctx.beginPath(); ctx.moveTo(x + 50 * (1 - k), top - 100); ctx.lineTo(x, top); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke(); glow(ctx, x, top, 20 * s, PALE, 0.9);
      ctx.restore();
    },
    impact(w, x, y, R) { w.fx.ring(x, y, 6, R * 1.1, ICE, 0.26, 5); w.particles.burst('spark', x, y - 10, 8, { colors: ['#ffffff', PALE, ICE], speed: 1.1 }); w.fx.light(x, y - 20, R * 3, CYAN, 0.22, 0.9); },
  },
  b: {   // Ice Spikes
    circle(ctx, x, y, R, a, T) {
      ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); neon(ctx);
      glow(ctx, 0, 0, R, DEEP, 0.35 * a);
      ctx.strokeStyle = rgba(PALE, 0.9 * a); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
      for (let i = 0; i < 12; i++) { const q = i * TAU / 12; ctx.fillStyle = rgba(ICE, 0.8 * a); ctx.beginPath(); ctx.moveTo(Math.cos(q) * R, Math.sin(q) * R); ctx.lineTo(Math.cos(q + 0.08) * R * 1.12, Math.sin(q + 0.08) * R * 1.12); ctx.lineTo(Math.cos(q + 0.16) * R, Math.sin(q + 0.16) * R); ctx.fill(); }
      ctx.restore();
    },
    arrow(ctx, x, y, k, s) {
      const top = y - 620 * (1 - k);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
      ctx.fillStyle = rgba(ICE, 0.85); ctx.beginPath(); ctx.moveTo(x, top + 16); ctx.lineTo(x - 7 * s, top - 64); ctx.lineTo(x + 7 * s, top - 64); ctx.closePath(); ctx.fill();
      glow(ctx, x, top, 22 * s, CYAN, 0.85); glow(ctx, x, top, 7, '#ffffff', 1);
      ctx.restore();
    },
    impact(w, x, y, R) { spikes(w, x, y, 6, 50); w.particles.burst('spark', x, y - 10, 9, { colors: ['#ffffff', ICE, PALE], speed: 1.3 }); w.fx.light(x, y - 20, R * 2.6, ICE, 0.22, 0.8); },
  },
  c: {   // Aurora Rain
    circle(ctx, x, y, R, a, T) {
      ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); neon(ctx, AURORA);
      glow(ctx, 0, 0, R * 1.15, AURORA, 0.25 * a); glow(ctx, 0, 0, R * 0.8, CYAN, 0.3 * a);
      for (let i = 0; i < 3; i++) { ctx.strokeStyle = rgba(i === 1 ? AURORA : ICE, 0.8 * a); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, R * (0.75 + i * 0.12), R * (0.75 + i * 0.12), T * (0.3 + i * 0.2), 0, TAU * 0.8); ctx.stroke(); }
      ctx.restore();
    },
    arrow(ctx, x, y, k, s) {
      const top = y - 620 * (1 - k);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, AURORA);
      const g = ctx.createLinearGradient(x, top - 140, x, top); g.addColorStop(0, rgba(AURORA, 0)); g.addColorStop(0.6, rgba(AURORA, 0.6)); g.addColorStop(1, rgba(ICE, 0.95));
      ctx.strokeStyle = g; ctx.lineWidth = 8 * s; ctx.beginPath(); ctx.moveTo(x, top - 140); ctx.lineTo(x, top); ctx.stroke();
      glow(ctx, x, top, 20 * s, ICE, 0.9);
      ctx.restore();
    },
    impact(w, x, y, R) { w.fx.ring(x, y, 6, R * 1.1, AURORA, 0.3, 5); w.particles.burst('holy', x, y - 14, 5, { r: 18, colors: [ICE, AURORA, '#ffffff'] }); w.fx.light(x, y - 20, R * 3, AURORA, 0.22, 1); },
  },
};

export const ABILITIES_YUANTAN = {
  yuantan_skill: { cast(world, p, aim) {
    const b = S(p).skill, look = ['a', 'b', 'c'].includes(b.style) ? b.style : 'a';
    let tgt = null, bd = Infinity;
    for (const e of foesOf(world, p)) { if (Math.hypot(e.x - p.x, e.y - p.y) > b.reach) continue; const d = Math.hypot(e.x - aim.x, e.y - aim.y); if (d < bd) { bd = d; tgt = e; } }
    const a = tgt ? Math.atan2(tgt.y - p.y, tgt.x - p.x) : aim.angle, m = handPos(p, a);
    const run = { tgt, hit: null, frozen: false };
    floatLabel(world, p, 'FROST ARROW', ICE); shout(p, 'frost', 0.7, 1.4);
    p.casting = Math.max(p.casting || 0, 0.25); p.facing = Math.cos(a) >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.35;
    const pr = new FrostArrow({ x: m.x, y: m.y, z: m.z, angle: a, team: p.team || 'player', source: p, style: 'arrow', speed: b.speed, dmg: b.dmg, pierce: 0,
      kind: 'ice', knockback: 8, life: b.reach * 1.2 / b.speed, radius: 18, glow: 120, color: ICE, homing: tgt ? 6 : 0, homingRange: 900,
      hitOpts: { isSkill: true, freeze: b.freeze, dmgType: 'physical' },
      onHit(w, t) { run.hit = t; run.frozen = !!(t.status && t.status.freeze > 0); frostHit(w, t, look); if (run.frozen) floatLabel(w, t, 'FROZEN', PALE); } });
    pr.look = look;
    world.add(pr);
    muzzleFx(world, m.x, m.y - m.z, a, ICE, 1.2);
    world.fx.light(p.x, p.y - (p.height || 104) * 0.6, 260, CYAN, 0.4, 0.9);
    sfx(world, 'arrow', p.x, { pitch: 0.75, vol: 0.85 }); sfx(world, 'ice', p.x, { pitch: 1.3, vol: 0.4 });
    return run;
  } },

  yuantan_ult: { cast(world, p, aim) {
    const b = S(p).ult, look = RAIN[b.style] || RAIN.a, h = p.height || 104;
    let ax = aim.x, ay = aim.y;
    { const dx = ax - p.x, dy = ay - p.y, d = Math.hypot(dx, dy); if (d > b.reach) { ax = p.x + dx / d * b.reach; ay = p.y + dy / d * b.reach; } }
    const R = b.r, inside = (t) => Math.hypot(t.x - ax, t.y - ay) <= R;
    const spots = [];
    for (let i = 0; i < b.count; i++) { const rr = Math.sqrt((i + 0.5) / b.count) * R * 0.92, q = i * 2.39996; spots.push([ax + Math.cos(q) * rr, ay + Math.sin(q) * rr * SQ * 2]); }
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    const gap = b.dur / Math.max(1, b.count - 1), life = b.delay + b.dur + b.fall + 0.9;
    p.casting = Math.max(p.casting || 0, 0.45); p.poseF = 2; p.poseT = 0.5;
    floatLabel(world, p, 'BLIZZARD VOLLEY', ICE); shout(p, 'blizzard', 1, 2, true);
    const m = handPos(p, -Math.PI / 2);
    world.fx.light(p.x, p.y - h * 0.6, 360, CYAN, 0.5, 1);
    world.particles.burst('holy', m.x, m.y - m.z, 14, { r: 30, colors: ['#ffffff', PALE, ICE] });
    sfx(world, 'arrow', p.x, { pitch: 0.6, vol: 0.9 }); sfx(world, 'ice', ax, { pitch: 0.8, vol: 0.5 });
    spawnEffect(world, { x: m.x, y: m.y, life: 0.4, topLayer: true, render(e, ctx) {   // the volley shot into the sky
      const k = e.t / 0.4, al = 1 - k;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) { ctx.strokeStyle = rgba(i ? ICE : '#ffffff', 0.8 * al); ctx.lineWidth = i ? 3 : 5; const y0 = m.y - m.z - k * 950; ctx.beginPath(); ctx.moveTo(m.x + i * 10 + i * k * 40, y0 + 150); ctx.lineTo(m.x + i * 10 + i * k * 60, y0); ctx.stroke(); }
      glow(ctx, m.x, m.y - m.z - k * 950, 60, PALE, 0.9 * al);
      ctx.restore();
    } });
    return spawnEffect(world, { x: ax, y: ay, life, topLayer: true, data: { A: [], n: 0, next: b.delay, hits: 0, rolled: new Set(), frozen: 0 }, update(e, w, dt) {
      const d = e.data;
      while (d.n < b.count && e.t >= d.next) {
        let [x, y] = spots[d.n];
        if (d.n % 4 === 3) { const L = foesOf(w, p).filter(inside); if (L.length) { const t = L[Math.floor(rng.next() * L.length)]; x = t.x + rng.range(-16, 16); y = t.y + rng.range(-10, 10); } }
        d.A.push({ x, y, t: 0, hit: false, s: 1 + rng.next() * 0.35 });
        d.n++; d.next += gap;
      }
      for (const ar of d.A) {
        ar.t += dt;
        if (!ar.hit && ar.t >= b.fall) {
          ar.hit = true;
          const hs = hitCircle(w, p, ar.x, ar.y, b.hitR, b.dmg, { isUlt: true, knockback: 4, kind: 'ice', dmgType: 'physical', color: ICE, flash: 0.05, filter: inside });
          for (const t of hs) {
            if (d.rolled.has(t)) continue;
            d.rolled.add(t);   // one freeze roll per foe per cast
            if (rng.next() < b.chance) { applyStatus(t, { freeze: b.freeze, source: p }); if (t.status && t.status.freeze > 0) { d.frozen++; floatLabel(w, t, 'FROZEN', PALE); spikes(w, t.x, t.y, 6, 60); } }
          }
          d.hits += hs.length;
          look.impact(w, ar.x, ar.y, b.hitR);
          if (d.n & 1) sfx(w, 'arrow', ar.x, { pitch: 1.3 + rng.next() * 0.3, vol: 0.25 });
        }
      }
      if (d.n >= b.count && e.t >= b.delay + b.dur + b.fall && !d.fin) {
        d.fin = true;
        w.fx.ring(ax, ay, 20, R * 1.15, PALE, 0.45, 9); w.fx.light(ax, ay - 40, R * 3, CYAN, 0.45, 1.2);
        w.particles.burst('holy', ax, ay - 30, 18, { r: R * 0.5, colors: ['#ffffff', PALE, ICE] }); w.shake(4, 0.2);
      }
    }, ground(e, ctx, w) {
      const T = (w && w.time) || e.t, k = Math.min(1, e.t / Math.max(0.01, b.delay)), end = b.delay + b.dur + b.fall + 0.3;
      const a = Math.min(1, k * 1.6) * (e.t > end ? Math.max(0, 1 - (e.t - end) / 0.6) : 1);
      if (a > 0.01) look.circle(ctx, ax, ay, R * (0.5 + 0.5 * k), a, T);
    }, top(e, ctx) {
      for (const ar of e.data.A) if (!ar.hit) look.arrow(ctx, ar.x, ar.y, Math.min(1, ar.t / b.fall), ar.s);
    }, lights(e, L) { L.add(ax, ay - 30, R * 1.6, { color: CYAN, intensity: 0.45, glow: 0.3 }); } });
  } },
};
