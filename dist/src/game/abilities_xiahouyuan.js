// XIAHOU YUAN (C014, class archer, code AC; MyTeam Warlords 2026-10-25). Art = c014_xiahouyuan #1 (assets/src/c014_xiahouyuan/install_xhy_hero.py).
// User kit: "มีสกิลยิงธนูพิษใส่ศัตรู 3 ดอกติด ถ้าโดนครบจะติดพิษแบบเพิ่มระดับ อัลติ ยิงสกิลลูกธนูหมู่ลงพื้นแบบฮองตง แต่เป็นธนูพิษ ทำสกิลเรืองแสงสีเขียวสวยๆ".
//   basic             archer_basic (Arrow Shot), his own basic stats
//   xiahouyuan_skill  Venom Volley   `count` (3) glowing green poison arrows at the foe nearest the aim point (<= reach), `gap` s apart:
//                                    each hit = dmg (x the hero page Damage like a basic hit) + 1 POISON level (game/effects.js); when
//                                    ALL `count` arrows hit the same foe it gets `bonus` more poison levels (max 5 like every effect)
//   xiahouyuan_ult    Venom Rain     (ultTarget) like Huang Zhong's Rain of Mount Dingjun: a glowing green circle (r) opens at the aim
//                                    point (<= reach), `count` poison arrows rain into it over `dur` s; each strikes the foes within
//                                    hitR for dmg + 1 POISON level
// Looks (user: "ออกแบบสกิลมาให้เลือก 3 แบบ"): stats.skill.style / stats.ult.style
//   skill  a  Viper Trio     emerald arrows with a glowing venom trail that drips green drops
//          b  Jade Comet     big jade comet arrows wrapped in a spiralling light ribbon
//          c  Serpent Fang   arrows with a wavy snake-like green trail; a green skull puff on each hit
// User picks (2026-10-25): skill look c, ult look b; icons skill = option 3, ult = option 2 (spares in assets/NPCSK).
//   ult    a  Venom Storm    green target circle + falling green streaks, poison mist rising
//          b  Jade Hail      a hexagon jade sigil, crystal-bright arrows, jade shards on impact
//          c  Toxic Bloom    each arrow bursts into a green bubble cloud, a ring of mist round the circle
import { spawnEffect } from './entity.js';
import { hitCircle } from './combat.js';
import { addEffect } from './effects.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5;
const GREEN = '#3dff7a', LIME = '#c6ff5a', DEEP = '#0f8a3c', JADE = '#5affc8', GOLD = '#ffd25a';
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;

/** Neon look for every stroke of the kit: a wide soft green halo (shadow blur) under the bright line. */
function neon(ctx, c = GREEN) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** Foes the hero can hit (enemies, or the other team in PvP / Bot Battle). */
function foesOf(world, p) { return (p.team && p.team !== 'player' ? world.players.filter((q) => q.team !== p.team) : world.enemies).filter(live); }

/** One poison level (+ the green puff). */
function poison(w, t, src, n = 1) {
  for (let i = 0; i < n; i++) addEffect(t, 'poison', src);
  w.particles.burst('spark', t.x, hy(t), 5 + n * 2, { colors: [LIME, GREEN, '#ffffff'], speed: 0.9 });
}

// ---------------------------------------------------------------- Venom Volley arrow looks (projectile q, ctx)
class VenomArrow extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, a = Math.atan2(this.vy, this.vx), ca = Math.cos(a), sa = Math.sin(a), T = this.age;
    const len = 70 * Math.min(1, this.age * 14 + 0.3);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
    if (this.look === 'b') {   // Jade Comet: wide comet tail + a spiralling ribbon
      this._trail((tx, ty, k, i) => { glow(ctx, tx, ty - this.z, 26 * k + 6, JADE, 0.32 * k); });
      ctx.strokeStyle = rgba(LIME, 0.9); ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) { const u = i / 16, px = x - ca * len * 1.6 * u, py = y - sa * len * 1.6 * u, o = Math.sin(u * 12 - T * 30) * 12 * (1 - u); i ? ctx.lineTo(px - sa * o, py + ca * o) : ctx.moveTo(px - sa * o, py + ca * o); }
      ctx.stroke();
      glow(ctx, x, y, 46, JADE, 0.75); glow(ctx, x, y, 16, '#ffffff', 1);
    } else if (this.look === 'c') {   // Serpent Fang: a wavy snake trail
      ctx.strokeStyle = rgba(GREEN, 0.85); ctx.lineWidth = 7;
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) { const u = i / 20, px = x - ca * len * 2 * u, py = y - sa * len * 2 * u, o = Math.sin(u * 14 - T * 26) * 10 * (1 - u * 0.6); i ? ctx.lineTo(px - sa * o, py + ca * o) : ctx.moveTo(px - sa * o, py + ca * o); }
      ctx.stroke();
      ctx.strokeStyle = rgba(LIME, 0.95); ctx.lineWidth = 2.5; ctx.stroke();
      glow(ctx, x, y, 34, GREEN, 0.7); glow(ctx, x, y, 10, '#ffffff', 1);
    } else {   // a: Viper Trio: a glowing venom trail with drips
      this._trail((tx, ty, k) => { glow(ctx, tx, ty - this.z, 14 * k + 4, GREEN, 0.4 * k); });
      ctx.strokeStyle = rgba(GREEN, 0.9); ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x - ca * len, y - sa * len); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
      for (let i = 1; i <= 3; i++) { const u = ((T * 3 + i / 3) % 1), px = x - ca * len * u, py = y - sa * len * u + u * u * 22; glow(ctx, px, py, 7, LIME, 0.9 * (1 - u)); }
      glow(ctx, x, y, 30, GREEN, 0.8); glow(ctx, x, y, 9, '#ffffff', 1);
    }
    // the arrow itself: a bright head + gold shaft + green fletching
    ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 12;
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - ca * 38, y - sa * 38); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = LIME; ctx.beginPath(); ctx.moveTo(x + ca * 12, y + sa * 12); ctx.lineTo(x - sa * 6, y + ca * 6); ctx.lineTo(x + sa * 6, y - ca * 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = DEEP; ctx.beginPath(); ctx.moveTo(x - ca * 38, y - sa * 38); ctx.lineTo(x - ca * 30 - sa * 7, y - sa * 30 + ca * 7); ctx.lineTo(x - ca * 30 + sa * 7, y - sa * 30 - ca * 7); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
/** Hit flash per look. */
function volleyHit(w, t, q, look) {
  impactFx(w, q.x, q.y - q.z, look === 'b' ? JADE : GREEN, 0.8);
  w.fx.light(t.x, hy(t), 180, GREEN, 0.3, 0.6);
  if (look === 'c') {   // a green skull-ish puff: a ring + rising mist
    w.fx.ring(t.x, hy(t), 6, 60, LIME, 0.3, 5);
    w.particles.burst('holy', t.x, hy(t) - 10, 6, { r: 18, colors: [GREEN, LIME, DEEP] });
  } else if (look === 'b') w.particles.burst('spark', q.x, q.y - q.z, 10, { colors: ['#ffffff', JADE, LIME], speed: 1.4 });
  else w.particles.burst('spark', q.x, q.y - q.z, 7, { colors: [LIME, GREEN, DEEP], speed: 1 });
}

// ---------------------------------------------------------------- Venom Rain looks (ground circle / falling arrow / impact)
const RAIN = {
  a: {   // Venom Storm
    circle(ctx, x, y, R, a, T) {
      ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); neon(ctx);
      glow(ctx, 0, 0, R * 1.1, GREEN, 0.35 * a);
      ctx.strokeStyle = rgba(GREEN, 0.9 * a); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(LIME, 0.7 * a); ctx.lineWidth = 3; ctx.setLineDash([22, 14]); ctx.lineDashOffset = -T * 60; ctx.beginPath(); ctx.arc(0, 0, R * 0.8, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      for (let i = 0; i < 6; i++) { const q = T * 0.8 + i * TAU / 6; glow(ctx, Math.cos(q) * R * 0.6, Math.sin(q) * R * 0.6, R * 0.35, DEEP, 0.25 * a); }
      ctx.restore();
    },
    arrow(ctx, x, y, k, s) {   // k 0..1 = fall progress
      const top = y - 620 * (1 - k);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
      ctx.strokeStyle = rgba(GREEN, 0.75); ctx.lineWidth = 6 * s; ctx.beginPath(); ctx.moveTo(x + 60 * (1 - k), top - 110); ctx.lineTo(x, top); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke(); glow(ctx, x, top, 20 * s, LIME, 0.85);
      ctx.restore();
    },
    impact(w, x, y, R) { w.fx.ring(x, y, 6, R * 1.1, GREEN, 0.26, 5); w.particles.burst('holy', x, y - 14, 4, { r: 16, colors: [GREEN, LIME, DEEP] }); w.fx.light(x, y - 20, R * 3, GREEN, 0.2, 0.9); },
  },
  b: {   // Jade Hail
    circle(ctx, x, y, R, a, T) {
      ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); neon(ctx, JADE);
      glow(ctx, 0, 0, R, JADE, 0.3 * a);
      for (let ring = 0; ring < 2; ring++) {
        const rr = R * (ring ? 0.62 : 1), q0 = (ring ? -T : T) * 0.5;
        ctx.strokeStyle = rgba(ring ? LIME : JADE, 0.9 * a); ctx.lineWidth = ring ? 3 : 5; ctx.beginPath();
        for (let i = 0; i <= 6; i++) { const q = q0 + i * TAU / 6; i ? ctx.lineTo(Math.cos(q) * rr, Math.sin(q) * rr) : ctx.moveTo(Math.cos(q) * rr, Math.sin(q) * rr); }
        ctx.stroke();
      }
      ctx.restore();
    },
    arrow(ctx, x, y, k, s) {
      const top = y - 620 * (1 - k);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, JADE);
      ctx.fillStyle = rgba(JADE, 0.85); ctx.beginPath(); ctx.moveTo(x, top + 14); ctx.lineTo(x - 7 * s, top - 60); ctx.lineTo(x + 7 * s, top - 60); ctx.closePath(); ctx.fill();
      glow(ctx, x, top, 24 * s, JADE, 0.8); glow(ctx, x, top, 8, '#ffffff', 1);
      ctx.restore();
    },
    impact(w, x, y, R) { w.fx.ring(x, y, 4, R, JADE, 0.22, 4); w.particles.burst('spark', x, y - 10, 9, { colors: ['#ffffff', JADE, LIME], speed: 1.3 }); w.fx.light(x, y - 20, R * 3, JADE, 0.22, 0.9); },
  },
  c: {   // Toxic Bloom
    circle(ctx, x, y, R, a, T) {
      ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); neon(ctx);
      glow(ctx, 0, 0, R * 1.15, DEEP, 0.4 * a);
      for (let i = 0; i < 14; i++) { const q = i * TAU / 14 + T * 0.4, b = 0.5 + 0.5 * Math.sin(T * 3 + i); glow(ctx, Math.cos(q) * R, Math.sin(q) * R, 40 + 20 * b, GREEN, 0.35 * a); }
      ctx.strokeStyle = rgba(LIME, 0.8 * a); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R * 0.95, 0, TAU); ctx.stroke();
      ctx.restore();
    },
    arrow(ctx, x, y, k, s) {
      const top = y - 620 * (1 - k);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
      ctx.strokeStyle = rgba(LIME, 0.8); ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.moveTo(x, top - 90); ctx.lineTo(x, top); ctx.stroke();
      glow(ctx, x, top, 16 * s, GREEN, 0.9); for (let i = 1; i <= 3; i++) glow(ctx, x + Math.sin(k * 20 + i) * 6, top - i * 26, 6, LIME, 0.6);
      ctx.restore();
    },
    impact(w, x, y, R) {   // a green bubble cloud
      for (let i = 0; i < 3; i++) w.fx.ring(x + rng.range(-20, 20), y + rng.range(-10, 10), 4, R * (0.5 + i * 0.2), i ? LIME : GREEN, 0.3, 4);
      w.particles.burst('holy', x, y - 18, 7, { r: 22, colors: [GREEN, LIME, '#eaffd0'] }); w.fx.light(x, y - 20, R * 3, GREEN, 0.24, 1);
    },
  },
};

export const ABILITIES_XIAHOUYUAN = {
  xiahouyuan_skill: { cast(world, p, aim) {
    const b = S(p).skill, look = ['a', 'b', 'c'].includes(b.style) ? b.style : 'a';
    // the foe nearest the aim point among those within reach (else just shoot along the aim)
    let tgt = null, bd = Infinity;
    for (const e of foesOf(world, p)) { if (Math.hypot(e.x - p.x, e.y - p.y) > b.reach) continue; const d = Math.hypot(e.x - aim.x, e.y - aim.y); if (d < bd) { bd = d; tgt = e; } }
    const run = { shots: 0, hits: 0, onTgt: 0, bonus: false, tgt };
    floatLabel(world, p, 'VENOM VOLLEY', GREEN); shout(p, 'volley', 0.7, 1.4);
    p.casting = Math.max(p.casting || 0, b.gap * b.count + 0.1); p.poseF = 2; p.poseT = b.gap * b.count;
    for (let i = 0; i < b.count; i++) {
      spawnEffect(world, { x: p.x, y: p.y, life: i * b.gap + 0.01, end(e, w) {
        if (gone(p)) return;
        const a = tgt && live(tgt) ? Math.atan2(hy(tgt) + (tgt.height || 80) * 0.5 - p.y, tgt.x - p.x) : aim.angle, m = handPos(p, a);
        p.facing = Math.cos(a) >= 0 ? 1 : -1; p.poseF = 3; p.poseT = b.gap;
        run.shots++;
        const pr = new VenomArrow({ x: m.x, y: m.y, z: m.z, angle: a, team: p.team || 'player', source: p, style: 'arrow', speed: b.speed, dmg: b.dmg,
          kind: 'phys', knockback: 6, life: b.reach * 1.15 / b.speed, radius: 16, glow: 80, color: GREEN, hitOpts: { isSkill: true },
          onHit(w2, t, q) {
            run.hits++; if (t === tgt) run.onTgt++;
            poison(w2, t, p);
            volleyHit(w2, t, q, look);
            // all arrows on the same foe: the poison goes up `bonus` more levels
            if (run.onTgt === b.count && !run.bonus && live(t)) { run.bonus = true; poison(w2, t, p, b.bonus); w2.fx.ring(t.x, t.y, 10, 120, LIME, 0.4, 7); floatLabel(w2, t, 'VENOM x' + (b.count + b.bonus), LIME); }
          } });
        pr.look = look;
        w.add(pr);
        muzzleFx(w, m.x, m.y - m.z, a, GREEN, 0.8);
        sfx(w, 'arrow', p.x, { vol: 0.55, pitch: 1.05 + i * 0.08 });
      } });
    }
    return run;
  } },

  xiahouyuan_ult: { cast(world, p, aim) {
    const b = S(p).ult, look = RAIN[b.style] || RAIN.a, h = p.height || 108;
    let ax = aim.x, ay = aim.y;
    { const dx = ax - p.x, dy = ay - p.y, d = Math.hypot(dx, dy); if (d > b.reach) { ax = p.x + dx / d * b.reach; ay = p.y + dy / d * b.reach; } }
    const R = b.r, inside = (t) => Math.hypot(t.x - ax, t.y - ay) <= R;
    const spots = [];
    for (let i = 0; i < b.count; i++) { const rr = Math.sqrt((i + 0.5) / b.count) * R * 0.92, q = i * 2.39996; spots.push([ax + Math.cos(q) * rr, ay + Math.sin(q) * rr * SQ * 2]); }
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    const gap = b.dur / Math.max(1, b.count - 1), life = b.delay + b.dur + b.fall + 0.9;
    p.casting = Math.max(p.casting || 0, 0.45); p.poseF = 2; p.poseT = 0.5;
    floatLabel(world, p, 'VENOM RAIN', GREEN); shout(p, 'rain', 1, 2, true);
    const m = handPos(p, -Math.PI / 2);
    world.fx.light(p.x, p.y - h * 0.6, 360, GREEN, 0.5, 1);
    world.particles.burst('holy', m.x, m.y - m.z, 14, { r: 30, colors: ['#ffffff', LIME, GREEN] });
    sfx(world, 'arrow', p.x, { pitch: 0.6, vol: 0.9 }); sfx(world, 'curse', ax, { pitch: 1.3, vol: 0.35 });
    spawnEffect(world, { x: m.x, y: m.y, life: 0.4, topLayer: true, render(e, ctx) {   // the volley shot into the sky
      const k = e.t / 0.4, al = 1 - k;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) { ctx.strokeStyle = rgba(i ? GREEN : '#ffffff', 0.8 * al); ctx.lineWidth = i ? 3 : 5; const y0 = m.y - m.z - k * 950; ctx.beginPath(); ctx.moveTo(m.x + i * 10 + i * k * 40, y0 + 150); ctx.lineTo(m.x + i * 10 + i * k * 60, y0); ctx.stroke(); }
      glow(ctx, m.x, m.y - m.z - k * 950, 60, LIME, 0.9 * al);
      ctx.restore();
    } });
    return spawnEffect(world, { x: ax, y: ay, life, topLayer: true, data: { A: [], n: 0, next: b.delay, hits: 0, foesHit: new Set() }, update(e, w, dt) {
      const d = e.data;
      while (d.n < b.count && e.t >= d.next) {
        let [x, y] = spots[d.n];
        if (d.n % 4 === 3) {   // every 4th arrow aims at a live foe inside the circle
          const L = foesOf(w, p).filter(inside);
          if (L.length) { const t = L[Math.floor(rng.next() * L.length)]; x = t.x + rng.range(-16, 16); y = t.y + rng.range(-10, 10); }
        }
        d.A.push({ x, y, t: 0, hit: false, s: 1 + rng.next() * 0.35 });
        d.n++; d.next += gap;
      }
      for (const ar of d.A) {
        ar.t += dt;
        if (!ar.hit && ar.t >= b.fall) {
          ar.hit = true;
          const hs = hitCircle(w, p, ar.x, ar.y, b.hitR, b.dmg, { isUlt: true, knockback: 4, kind: 'phys', color: GREEN, flash: 0.05, filter: inside });
          for (const t of hs) { d.foesHit.add(t); poison(w, t, p); }
          d.hits += hs.length;
          look.impact(w, ar.x, ar.y, b.hitR);
          if (d.n & 1) sfx(w, 'arrow', ar.x, { pitch: 1.3 + rng.next() * 0.3, vol: 0.25 });
        }
      }
      if (d.n >= b.count && e.t >= b.delay + b.dur + b.fall && !d.fin) {
        d.fin = true;
        w.fx.ring(ax, ay, 20, R * 1.15, LIME, 0.45, 9); w.fx.light(ax, ay - 40, R * 3, GREEN, 0.45, 1.2);
        w.particles.burst('holy', ax, ay - 30, 18, { r: R * 0.5, colors: ['#ffffff', LIME, GREEN] }); w.shake(4, 0.2);
      }
    }, ground(e, ctx, w) {
      const T = (w && w.time) || e.t, k = Math.min(1, e.t / Math.max(0.01, b.delay)), end = b.delay + b.dur + b.fall + 0.3;
      const a = Math.min(1, k * 1.6) * (e.t > end ? Math.max(0, 1 - (e.t - end) / 0.6) : 1);
      if (a > 0.01) look.circle(ctx, ax, ay, R * (0.5 + 0.5 * k), a, T);
    }, top(e, ctx) {
      for (const ar of e.data.A) if (!ar.hit) look.arrow(ctx, ar.x, ar.y, Math.min(1, ar.t / b.fall), ar.s);
    }, lights(e, L) { L.add(ax, ay - 30, R * 1.6, { color: GREEN, intensity: 0.45, glow: 0.3 }); } });
  } },
};
