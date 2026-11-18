// HAN SUI (C113, class archer, code AC; MyTeam Warlords 2026-10-25). Art = c014_xiahouyuan #5 (assets/src/c113_hansui/install_hs_hero.py).
// User kit: "มีสกิลโจมตีแบบทะลุทุกเป้า เมื่อโดนจะติด stun 2 วิ อัลติสกิลหมู่ ยิงห่าธนูเหล็ก ทำให้ติดสถานะ หวาดกลัวเลเวล 3 ออกแบบให้สวยๆ".
//   basic          archer_basic (Arrow Shot), his own basic stats
//   hansui_skill   Piercing Shot      one great arrow along the aim (len px): it flies THROUGH every foe on its way; each one hit takes dmg
//                                     (x the hero page Damage like a basic hit) and is STUNNED `stun` s (dealDamage opts.stun: only a hit
//                                     that lands stuns, ccResist / CC immunity apply)
//   hansui_ult     Iron Arrow Storm   (ultTarget) like Huang Zhong's arrow rain: a circle (r) at the aim point (<= reach), `count` heavy
//                                     iron arrows fall in it over `dur` s; each hits the foes within hitR for dmg and puts FEAR at level
//                                     `fear` (3) on them (game/effects.js; a foe already at 3+ keeps its level, the 5 s timer restarts)
// Looks (user: "ทำสกิลมา 3 แบบให้เลือก"): stats.skill.style / stats.ult.style
//   skill  a  Sun Lance        a golden light lance: long straight beam trail, shock rings on every foe it passes
//          b  Thunder Bolt     a white-blue arrow crackling with lightning along its path
//          c  Phoenix Feather  a fiery gold-orange arrow with flame-wing streaks
// User picks (2026-10-25): skill look c, ult look a; icons skill = option 1, ult = option 2 (spares in assets/NPCSK).
//   ult    a  Iron Hail        a dark iron circle with red runes, heavy steel arrows with red-hot tips
//          b  Ember Storm      red-hot streaks rain into a glowing ember field, sparks fly
//          c  Dread Sky        a purple fear sigil with a ghostly skull, dark mist, iron arrows
import { spawnEffect } from './entity.js';
import { hitCircle } from './combat.js';
import { addEffect, effectLvl } from './effects.js';
import { MTW_FORMULA as MF } from '../data/config.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5;
const GOLD = '#ffd25a', WHITE = '#fffbe6', SKY = '#9fe0ff', BLUE = '#4aa8ff', FIRE = '#ff8a2a', EMBER = '#ff4a1a', IRON = '#3a3f4a', STEEL = '#9aa4b4', DREAD = '#a04aff';
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
function foesOf(world, p) { return (p.team && p.team !== 'player' ? world.players.filter((q) => q.team !== p.team) : world.enemies).filter(live); }

/** FEAR at level >= n (a foe already there keeps its level; the timer restarts). */
function fear(t, src, n) {
  while (effectLvl(t, 'fear') < n) if (!addEffect(t, 'fear', src)) break;
  const f = t.effects && t.effects.fear; if (f) f.t = MF.effects.dur;
}

// ---------------------------------------------------------------- Piercing Shot arrow (looks a / b / c)
const LANCE_COL = { a: [GOLD, WHITE], b: [SKY, '#ffffff'], c: [FIRE, GOLD] };
class PierceArrow extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, a = Math.atan2(this.vy, this.vx), ca = Math.cos(a), sa = Math.sin(a), T = this.age;
    const [c0, c1] = LANCE_COL[this.look] || LANCE_COL.a, len = Math.min(420, this.age * 2600);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, c0);
    // the long straight beam behind the arrow
    const g = ctx.createLinearGradient(x, y, x - ca * len, y - sa * len); g.addColorStop(0, rgba(c0, 0.9)); g.addColorStop(1, rgba(c0, 0));
    ctx.strokeStyle = g; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - ca * len, y - sa * len); ctx.stroke();
    ctx.strokeStyle = rgba(c1, 0.95); ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - ca * len * 0.7, y - sa * len * 0.7); ctx.stroke();
    if (this.look === 'b') {   // lightning crackle along the path
      ctx.strokeStyle = rgba('#ffffff', 0.9); ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i <= 10; i++) { const u = i / 10, o = (i % 2 ? 1 : -1) * (6 + 8 * Math.abs(Math.sin(T * 50 + i))), px = x - ca * len * u * 0.9, py = y - sa * len * u * 0.9; i ? ctx.lineTo(px - sa * o, py + ca * o) : ctx.moveTo(px, py); }
      ctx.stroke(); glow(ctx, x, y, 50, BLUE, 0.6);
    } else if (this.look === 'c') {   // flame wings
      for (const side of [-1, 1]) {
        ctx.fillStyle = rgba(FIRE, 0.55); ctx.beginPath(); ctx.moveTo(x - ca * 20, y - sa * 20);
        const wx = x - ca * 90 - sa * side * (36 + Math.sin(T * 30) * 6), wy = y - sa * 90 + ca * side * (36 + Math.sin(T * 30) * 6);
        ctx.quadraticCurveTo(x - ca * 40 - sa * side * 40, y - sa * 40 + ca * side * 40, wx, wy); ctx.lineTo(x - ca * 70, y - sa * 70); ctx.closePath(); ctx.fill();
      }
      glow(ctx, x, y, 48, FIRE, 0.7);
    } else glow(ctx, x, y, 44, GOLD, 0.7);
    glow(ctx, x, y, 14, '#ffffff', 1);
    // the arrow: a long gold shaft and a big bright head
    ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 14;
    ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - ca * 50, y - sa * 50); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(x + ca * 18, y + sa * 18); ctx.lineTo(x - sa * 8, y + ca * 8); ctx.lineTo(x + sa * 8, y - ca * 8); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
function pierceHit(w, t, q, look) {
  const [c0] = LANCE_COL[look] || LANCE_COL.a;
  impactFx(w, t.x, hy(t), c0, 1);
  w.fx.ring(t.x, hy(t), 8, 90, c0, 0.3, 6);
  w.fx.light(t.x, hy(t), 200, c0, 0.35, 0.7);
  w.particles.burst('spark', t.x, hy(t), 10, { colors: ['#ffffff', c0, look === 'c' ? EMBER : GOLD], speed: 1.4 });
  w.hitstop(0.03);
}

// ---------------------------------------------------------------- Iron Arrow Storm looks
function ironArrow(ctx, x, top, s, tip) {   // a heavy steel arrow pointing down with a glowing tip
  ctx.strokeStyle = IRON; ctx.lineWidth = 5 * s; ctx.beginPath(); ctx.moveTo(x, top - 70 * s); ctx.lineTo(x, top); ctx.stroke();
  ctx.strokeStyle = STEEL; ctx.lineWidth = 2 * s; ctx.stroke();
  ctx.fillStyle = tip; ctx.beginPath(); ctx.moveTo(x, top + 14 * s); ctx.lineTo(x - 7 * s, top - 2); ctx.lineTo(x + 7 * s, top - 2); ctx.closePath(); ctx.fill();
}
const STORM = {
  a: {   // Iron Hail
    circle(ctx, x, y, R, a, T) {
      ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); neon(ctx, EMBER);
      glow(ctx, 0, 0, R * 1.05, '#20242c', 0.45 * a);
      ctx.strokeStyle = rgba(EMBER, 0.9 * a); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(STEEL, 0.8 * a); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R * 0.78, 0, TAU); ctx.stroke();
      for (let i = 0; i < 8; i++) { const q = T * 0.6 + i * TAU / 8; ctx.save(); ctx.rotate(q); ctx.strokeStyle = rgba(EMBER, 0.85 * a); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(R * 0.82, -10); ctx.lineTo(R * 0.94, 0); ctx.lineTo(R * 0.82, 10); ctx.stroke(); ctx.restore(); }
      ctx.restore();
    },
    arrow(ctx, x, y, k, s) { const top = y - 620 * (1 - k); ctx.save(); neon(ctx, EMBER); ironArrow(ctx, x, top, s, EMBER); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, top + 6, 16 * s, EMBER, 0.8); ctx.restore(); },
    impact(w, x, y, R) { w.fx.ring(x, y, 4, R, EMBER, 0.24, 4); w.particles.burst('spark', x, y - 8, 9, { colors: ['#ffffff', EMBER, FIRE], speed: 1.3 }); w.fx.light(x, y - 20, R * 2.6, EMBER, 0.22, 0.8); },
  },
  b: {   // Ember Storm
    circle(ctx, x, y, R, a, T) {
      ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); neon(ctx, FIRE);
      glow(ctx, 0, 0, R * 1.15, EMBER, 0.35 * a); glow(ctx, 0, 0, R * 0.6, FIRE, 0.3 * a);
      for (let i = 0; i < 16; i++) { const q = i * TAU / 16 + T * 0.3, b = 0.5 + 0.5 * Math.sin(T * 4 + i * 1.7); glow(ctx, Math.cos(q) * R * 0.95, Math.sin(q) * R * 0.95, 18 + 16 * b, FIRE, 0.5 * a); }
      ctx.strokeStyle = rgba(GOLD, 0.85 * a); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
      ctx.restore();
    },
    arrow(ctx, x, y, k, s) {
      const top = y - 620 * (1 - k);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, FIRE);
      ctx.strokeStyle = rgba(FIRE, 0.8); ctx.lineWidth = 7 * s; ctx.beginPath(); ctx.moveTo(x + 40 * (1 - k), top - 120); ctx.lineTo(x, top); ctx.stroke();
      ctx.strokeStyle = rgba(GOLD, 0.95); ctx.lineWidth = 2.5; ctx.stroke(); glow(ctx, x, top, 20 * s, EMBER, 0.9);
      ctx.restore();
    },
    impact(w, x, y, R) { w.fx.ring(x, y, 6, R * 1.1, FIRE, 0.26, 5); w.particles.burst('spark', x, y - 10, 12, { colors: [GOLD, FIRE, EMBER], speed: 1.6 }); w.fx.light(x, y - 20, R * 3, FIRE, 0.25, 1); },
  },
  c: {   // Dread Sky
    circle(ctx, x, y, R, a, T) {
      ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); neon(ctx, DREAD);
      glow(ctx, 0, 0, R * 1.1, '#2a0a3a', 0.5 * a); glow(ctx, 0, 0, R * 0.7, DREAD, 0.25 * a);
      ctx.strokeStyle = rgba(DREAD, 0.9 * a); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
      ctx.setLineDash([16, 12]); ctx.lineDashOffset = T * 50; ctx.strokeStyle = rgba('#e0b0ff', 0.7 * a); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R * 0.72, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
      // the ghostly fear face rising over the circle
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; const fy = y - 90 - Math.sin(T * 2) * 8, fa = 0.45 * a;
      glow(ctx, x, fy, 90, DREAD, fa);
      ctx.fillStyle = rgba('#1a0626', 0.7 * a); ctx.beginPath(); ctx.ellipse(x - 26, fy - 6, 14, 18, 0, 0, TAU); ctx.ellipse(x + 26, fy - 6, 14, 18, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x, fy + 34, 18, 22, 0, 0, TAU); ctx.fill();
      ctx.restore();
    },
    arrow(ctx, x, y, k, s) { const top = y - 620 * (1 - k); ctx.save(); neon(ctx, DREAD); ironArrow(ctx, x, top, s, '#e0b0ff'); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, top + 6, 16 * s, DREAD, 0.8); ctx.restore(); },
    impact(w, x, y, R) { w.fx.ring(x, y, 4, R * 1.1, DREAD, 0.3, 5); w.particles.burst('holy', x, y - 14, 5, { r: 18, colors: [DREAD, '#e0b0ff', '#2a0a3a'] }); w.fx.light(x, y - 20, R * 2.6, DREAD, 0.22, 0.9); },
  },
};

export const ABILITIES_HANSUI = {
  hansui_skill: { cast(world, p, aim) {
    const b = S(p).skill, look = ['a', 'b', 'c'].includes(b.style) ? b.style : 'a', a = aim.angle, m = handPos(p, a);
    const run = { hit: [], stunned: 0 };
    floatLabel(world, p, 'PIERCING SHOT', LANCE_COL[look][0]); shout(p, 'pierce', 0.7, 1.4);
    p.casting = Math.max(p.casting || 0, 0.25); p.facing = Math.cos(a) >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.35;
    const pr = new PierceArrow({ x: m.x, y: m.y, z: m.z, angle: a, team: p.team || 'player', source: p, style: 'arrow', speed: b.speed, dmg: b.dmg, pierce: 99,
      kind: 'phys', knockback: 10, life: b.len / b.speed, radius: b.width / 2, glow: 120, color: GOLD, hitOpts: { isSkill: true, stun: b.stun, heavy: true },
      onHit(w, t, q) { run.hit.push(t); if (t.status && t.status.stun > 0) run.stunned++; pierceHit(w, t, q, look); } });
    pr.look = look;
    world.add(pr);
    muzzleFx(world, m.x, m.y - m.z, a, LANCE_COL[look][0], 1.3);
    world.fx.light(p.x, p.y - (p.height || 104) * 0.6, 280, LANCE_COL[look][0], 0.4, 0.9);
    world.camera.kick(-Math.cos(a), -Math.sin(a), 5); world.shake(3, 0.12);
    sfx(world, 'arrow', p.x, { pitch: 0.6, vol: 0.9 }); sfx(world, 'hit_heavy', p.x, { pitch: 1.4, vol: 0.4 });
    return run;
  } },

  hansui_ult: { cast(world, p, aim) {
    const b = S(p).ult, look = STORM[b.style] || STORM.a, h = p.height || 104;
    let ax = aim.x, ay = aim.y;
    { const dx = ax - p.x, dy = ay - p.y, d = Math.hypot(dx, dy); if (d > b.reach) { ax = p.x + dx / d * b.reach; ay = p.y + dy / d * b.reach; } }
    const R = b.r, inside = (t) => Math.hypot(t.x - ax, t.y - ay) <= R;
    const spots = [];
    for (let i = 0; i < b.count; i++) { const rr = Math.sqrt((i + 0.5) / b.count) * R * 0.92, q = i * 2.39996; spots.push([ax + Math.cos(q) * rr, ay + Math.sin(q) * rr * SQ * 2]); }
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    const gap = b.dur / Math.max(1, b.count - 1), life = b.delay + b.dur + b.fall + 0.9;
    p.casting = Math.max(p.casting || 0, 0.45); p.poseF = 2; p.poseT = 0.5;
    floatLabel(world, p, 'IRON ARROW STORM', EMBER); shout(p, 'storm', 1, 2, true);
    const m = handPos(p, -Math.PI / 2);
    world.fx.light(p.x, p.y - h * 0.6, 360, FIRE, 0.5, 1);
    world.particles.burst('spark', m.x, m.y - m.z, 16, { colors: ['#ffffff', FIRE, STEEL], speed: 1.6 });
    sfx(world, 'arrow', p.x, { pitch: 0.5, vol: 1 }); sfx(world, 'boss_roar', ax, { pitch: 1.4, vol: 0.3 });
    spawnEffect(world, { x: m.x, y: m.y, life: 0.4, topLayer: true, render(e, ctx) {   // the volley shot into the sky
      const k = e.t / 0.4, al = 1 - k;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (let i = -3; i <= 3; i++) { ctx.strokeStyle = rgba(i ? FIRE : '#ffffff', 0.8 * al); ctx.lineWidth = i ? 3 : 5; const y0 = m.y - m.z - k * 950; ctx.beginPath(); ctx.moveTo(m.x + i * 9 + i * k * 40, y0 + 150); ctx.lineTo(m.x + i * 9 + i * k * 60, y0); ctx.stroke(); }
      glow(ctx, m.x, m.y - m.z - k * 950, 60, FIRE, 0.9 * al);
      ctx.restore();
    } });
    return spawnEffect(world, { x: ax, y: ay, life, topLayer: true, data: { A: [], n: 0, next: b.delay, hits: 0, foesHit: new Set() }, update(e, w, dt) {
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
          const hs = hitCircle(w, p, ar.x, ar.y, b.hitR, b.dmg, { isUlt: true, knockback: 6, kind: 'phys', color: STEEL, flash: 0.05, filter: inside });
          for (const t of hs) { if (!d.foesHit.has(t)) w.fx.number(t.x, t.y - (t.height || 80) - 20, 0, { text: 'FEAR', color: '#e0b0ff' }); d.foesHit.add(t); fear(t, p, b.fear); }
          d.hits += hs.length;
          look.impact(w, ar.x, ar.y, b.hitR);
          if (hs.length) w.shake(2, 0.06);
          if (d.n & 1) sfx(w, 'arrow', ar.x, { pitch: 1.1 + rng.next() * 0.3, vol: 0.25 });
        }
      }
      if (d.n >= b.count && e.t >= b.delay + b.dur + b.fall && !d.fin) {
        d.fin = true;
        w.fx.ring(ax, ay, 20, R * 1.15, EMBER, 0.45, 9); w.fx.light(ax, ay - 40, R * 3, FIRE, 0.45, 1.2); w.shake(5, 0.2);
      }
    }, ground(e, ctx, w) {
      const T = (w && w.time) || e.t, k = Math.min(1, e.t / Math.max(0.01, b.delay)), end = b.delay + b.dur + b.fall + 0.3;
      const a = Math.min(1, k * 1.6) * (e.t > end ? Math.max(0, 1 - (e.t - end) / 0.6) : 1);
      if (a > 0.01) look.circle(ctx, ax, ay, R * (0.5 + 0.5 * k), a, T);
    }, top(e, ctx) {
      for (const ar of e.data.A) if (!ar.hit) look.arrow(ctx, ar.x, ar.y, Math.min(1, ar.t / b.fall), ar.s);
    }, lights(e, L) { L.add(ax, ay - 30, R * 1.6, { color: FIRE, intensity: 0.4, glow: 0.3 }); } });
  } },
};
