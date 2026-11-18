// HUO JUN (C150, class archer, code AC; MyTeam Warlords 2026-10-25). Art = the NPCTOWN Wind Ranger (assets/src/c150_huojun/install_hj_hero.py).
// User kit: "สกิลยิงธนู กดใช้จะยิงเป็นธนูน้ำแล้วศัตรูมีโอกาสติดเปียกทับซ้อนได้ อัลติยิงธนูน้ำเป็นแนวลึก โดนศัตรูติดเปียก ทำสกิลเป็นสกิลน้ำเรืองแสงพุ่งใส่".
//   huojun_basic   Arrow Shot / Water Arrow   one arrow; while Tide Quiver is on it is a glowing WATER arrow: every hit has `chance` to add
//                                             1 WET level (game/effects.js - wet stacks up to level 5)
//   huojun_skill   Tide Quiver   for `dur` s his arrows turn to water (above) + one glowing water arrow at once at the foe nearest the aim
//   huojun_ult     Tidal Surge   a giant water arrow becomes a rushing wave down a long line (len x width) from him: every foe in it
//                                takes dmg (x the hero page Damage like a basic hit) and gets `wet` WET levels
// Looks (user: "ทำสกิลให้เลือก 3 แบบ"): stats.skill.style / stats.ult.style
//   skill  a  Aqua Ring     water rings orbit him while it lasts; arrows with a bubble trail
//          b  Tidal Spiral  arrows wrapped in a spiralling water ribbon; a swirl at his feet
//          c  Pearl Drop    glowing pearl-white arrows, a big droplet splash on every hit
// User picks (2026-10-25): skill look c, ult look c; icons skill = option 3, ult = option 2 (spares in assets/NPCSK).
//   ult    a  Tidal Wave    a foaming wave band rushes down the line
//          b  Water Dragon  a glowing water dragon snakes down the line
//          c  Ocean Lance   a giant aqua beam-lance with foam rings along it
import { spawnEffect } from './entity.js';
import { dealDamage, areaFoe } from './combat.js';
import { addEffect } from './effects.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5;
const AQUA = '#3ae0ff', TEAL = '#2ac8c0', FOAM = '#e8fdff', OCEAN = '#1a6ae0', PEARL = '#f4fbff';
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
const tideOn = (p, w) => !!(p && p._hjTideUntil > w.time);
function neon(ctx, c = AQUA) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
function foesOf(world, p) { return (p.team && p.team !== 'player' ? world.players.filter((q) => q.team !== p.team) : world.enemies).filter(live); }
function areaFoesOf(world, p) { return (p.team && p.team !== 'player' ? world.players.filter((q) => q.team !== p.team) : world.enemies).filter(liveA); }
function splash(w, x, y, s = 1) {
  w.fx.ring(x, y, 6, 70 * s, AQUA, 0.3, 5);
  w.particles.burst('spark', x, y, 10, { colors: [FOAM, AQUA, OCEAN], speed: 1.2 * s });
  w.fx.light(x, y, 160 * s, AQUA, 0.3, 0.6);
}

// ---------------------------------------------------------------- the water arrow (looks a / b / c)
class WaterArrow extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, a = Math.atan2(this.vy, this.vx), ca = Math.cos(a), sa = Math.sin(a), T = this.age, len = 80 * Math.min(1, T * 14 + 0.3);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
    if (this.look === 'b') {   // spiralling water ribbon
      for (const ph of [0, Math.PI]) {
        ctx.strokeStyle = rgba(ph ? TEAL : AQUA, 0.85); ctx.lineWidth = 4; ctx.beginPath();
        for (let i = 0; i <= 16; i++) { const u = i / 16, px = x - ca * len * 1.5 * u, py = y - sa * len * 1.5 * u, o = Math.sin(u * 10 - T * 34 + ph) * 10 * (1 - u * 0.5); i ? ctx.lineTo(px - sa * o, py + ca * o) : ctx.moveTo(px - sa * o, py + ca * o); }
        ctx.stroke();
      }
      glow(ctx, x, y, 36, AQUA, 0.75);
    } else if (this.look === 'c') {   // pearl
      this._trail((tx, ty, k) => { glow(ctx, tx, ty - this.z, 16 * k + 4, PEARL, 0.35 * k); });
      glow(ctx, x, y, 34, PEARL, 0.85); glow(ctx, x, y, 14, AQUA, 0.8);
    } else {   // a: bubble trail
      this._trail((tx, ty, k, i) => { glow(ctx, tx, ty - this.z, 12 * k + 4, AQUA, 0.4 * k); if (i % 3 === 1) { ctx.strokeStyle = rgba(FOAM, 0.8 * k); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(tx + Math.sin(i + T * 9) * 6, ty - this.z - 6, 3 + 3 * k, 0, TAU); ctx.stroke(); } });
      glow(ctx, x, y, 34, AQUA, 0.8);
    }
    glow(ctx, x, y, 10, '#ffffff', 1);
    ctx.strokeStyle = rgba(FOAM, 0.95); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - ca * 40, y - sa * 40); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = this.look === 'c' ? PEARL : AQUA; ctx.beginPath(); ctx.moveTo(x + ca * 14, y + sa * 14); ctx.lineTo(x - sa * 7, y + ca * 7); ctx.lineTo(x + sa * 7, y - ca * 7); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
/** One water arrow (basic under Tide Quiver, or the skill's opening shot). */
function waterArrow(world, p, a, dmg, opts = {}) {
  const b = S(p).basic, k = S(p).skill, look = ['a', 'b', 'c'].includes(k.style) ? k.style : 'a', m = handPos(p, a);
  const pr = new WaterArrow({ x: m.x, y: m.y, z: m.z, angle: a, team: p.team || 'player', source: p, style: 'arrow', speed: b.speed * 1.05, dmg,
    kind: 'water', knockback: 8, life: b.range / b.speed, radius: 14, glow: 80, color: AQUA, hitOpts: Object.assign({ dmgType: 'physical' }, opts.hitOpts || {}),
    onHit(w, t, q) {
      if (rng.next() < k.chance) { addEffect(t, 'wet', p); p._hjWets = (p._hjWets || 0) + 1; }
      if (look === 'c') { splash(w, q.x, q.y - q.z, 1.3); w.particles.burst('holy', q.x, q.y - q.z, 6, { r: 20, colors: [PEARL, AQUA] }); }
      else splash(w, q.x, q.y - q.z, 0.9);
    } });
  pr.look = look;
  world.add(pr);
  muzzleFx(world, m.x, m.y - m.z, a, AQUA, 0.8);
  return pr;
}

// ---------------------------------------------------------------- Tidal Surge looks (line from (x0,y0) along (ux,uy), front u in px)
const SURGE = {
  a: {   // Tidal Wave: a foaming band rushing forward
    draw(ctx, x0, y0, ux, uy, front, L, W, a, T) {
      ctx.save(); ctx.translate(x0, y0); ctx.rotate(Math.atan2(uy, ux)); neon(ctx);
      const g = ctx.createLinearGradient(Math.max(0, front - 380), 0, front, 0); g.addColorStop(0, rgba(OCEAN, 0)); g.addColorStop(0.7, rgba(AQUA, 0.55 * a)); g.addColorStop(1, rgba(FOAM, 0.9 * a));
      ctx.fillStyle = g; ctx.fillRect(Math.max(0, front - 380), -W * 0.32, Math.min(380, front), W * 0.64);
      ctx.strokeStyle = rgba(FOAM, 0.9 * a); ctx.lineWidth = 6; ctx.beginPath();
      for (let i = 0; i <= 12; i++) { const yy = -W * 0.32 + i * W * 0.64 / 12, xx = front + Math.sin(i * 1.3 + T * 14) * 10; i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
      ctx.stroke();
      for (let i = 0; i < 6; i++) glow(ctx, front - 40 - i * 50, Math.sin(T * 9 + i) * W * 0.2, 26, AQUA, 0.4 * a);
      ctx.restore();
    },
  },
  b: {   // Water Dragon
    draw(ctx, x0, y0, ux, uy, front, L, W, a, T) {
      ctx.save(); ctx.translate(x0, y0); ctx.rotate(Math.atan2(uy, ux)); neon(ctx, TEAL);
      ctx.strokeStyle = rgba(AQUA, 0.8 * a); ctx.lineWidth = 26; ctx.beginPath();
      const tail = Math.max(0, front - 520);
      for (let i = 0; i <= 26; i++) { const xx = tail + (front - tail) * i / 26, yy = Math.sin(xx * 0.018 - T * 10) * W * 0.22; i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
      ctx.stroke(); ctx.strokeStyle = rgba(FOAM, 0.85 * a); ctx.lineWidth = 7; ctx.stroke();
      const hy0 = Math.sin(front * 0.018 - T * 10) * W * 0.22;   // the dragon head: a glowing blob with two horns and eyes
      glow(ctx, front, hy0, 60, AQUA, 0.85 * a); glow(ctx, front, hy0, 24, '#ffffff', a);
      ctx.strokeStyle = rgba(FOAM, a); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(front - 10, hy0 - 18); ctx.lineTo(front - 40, hy0 - 44); ctx.moveTo(front - 10, hy0 + 18); ctx.lineTo(front - 40, hy0 + 44); ctx.stroke();
      ctx.restore();
    },
  },
  c: {   // Ocean Lance
    draw(ctx, x0, y0, ux, uy, front, L, W, a, T) {
      ctx.save(); ctx.translate(x0, y0); ctx.rotate(Math.atan2(uy, ux)); neon(ctx);
      const g = ctx.createLinearGradient(0, 0, front, 0); g.addColorStop(0, rgba(OCEAN, 0.2 * a)); g.addColorStop(1, rgba(AQUA, 0.8 * a));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -W * 0.18); ctx.lineTo(front, -W * 0.08); ctx.lineTo(front + 40, 0); ctx.lineTo(front, W * 0.08); ctx.lineTo(0, W * 0.18); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba(FOAM, 0.95 * a); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(front + 40, 0); ctx.stroke();
      for (let i = 1; i <= 5; i++) { const xx = (front * i / 6 + T * 300) % Math.max(1, front); ctx.strokeStyle = rgba(FOAM, 0.6 * a); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(xx, 0, 10, W * 0.3, 0, 0, TAU); ctx.stroke(); }
      glow(ctx, front + 20, 0, 50, AQUA, 0.8 * a);
      ctx.restore();
    },
  },
};

export const ABILITIES_HUOJUN = {
  huojun_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx;
    if (tideOn(p, world)) { waterArrow(world, p, aim.angle, b.dmg); sfx(world, 'arrow', p.x, { vol: 0.5, pitch: 1.1 + Math.random() * 0.1 }); return; }
    const m = handPos(p, aim.angle);
    world.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: aim.angle, team: p.team || 'player', source: p, style: 'arrow', speed: b.speed, dmg: b.dmg,
      color: F.main, streak: F.alt, fletch: F.dark, life: b.range / b.speed, radius: 12, kind: 'phys', knockback: 8, onHit(w, t, q) { impactFx(w, q.x, q.y - q.z, '#ffffff', 0.5); } }));
    muzzleFx(world, m.x, m.y - m.z, aim.angle, F.alt, 0.5);
    sfx(world, 'arrow', p.x, { vol: 0.5, pitch: 0.95 + Math.random() * 0.15 });
  } },

  huojun_skill: { cast(world, p, aim) {
    const k = S(p).skill, look = ['a', 'b', 'c'].includes(k.style) ? k.style : 'a';
    p._hjTideUntil = world.time + k.dur;
    floatLabel(world, p, 'TIDE QUIVER', AQUA); shout(p, 'tide', 0.7, 1.4);
    world.fx.ring(p.x, p.y, 10, 120, AQUA, 0.4, 7); world.fx.light(p.x, p.y - 50, 280, AQUA, 0.45, 1);
    sfx(world, 'blessing', p.x, { vol: 0.35, pitch: 1.5 });
    // one water arrow at once at the foe nearest the aim point
    let tgt = null, bd = Infinity;
    for (const e of foesOf(world, p)) { if (Math.hypot(e.x - p.x, e.y - p.y) > S(p).basic.range) continue; const d = Math.hypot(e.x - aim.x, e.y - aim.y); if (d < bd) { bd = d; tgt = e; } }
    waterArrow(world, p, tgt ? Math.atan2(tgt.y - p.y, tgt.x - p.x) : aim.angle, k.dmg, { hitOpts: { isSkill: true } });
    p.poseF = 3; p.poseT = 0.3;
    if (p._hjAura && !p._hjAura.dead) p._hjAura.t = p._hjAura.life;
    p._hjAura = spawnEffect(world, { x: p.x, y: p.y, life: k.dur, update(e) { if (gone(p) || p._hjAura !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
      ground(e, ctx, w) {
        const T = (w && w.time) || e.t, al = Math.min(1, e.t * 4, (k.dur - e.t) * 3);
        ctx.save(); ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ); neon(ctx);
        if (look === 'b') { for (let i = 0; i < 3; i++) { const q = T * 4 + i * TAU / 3; ctx.strokeStyle = rgba(i ? TEAL : AQUA, 0.8 * al); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 60 + i * 12, q, q + 2.2); ctx.stroke(); } }
        else { glow(ctx, 0, 0, 80, AQUA, 0.3 * al); ctx.strokeStyle = rgba(FOAM, 0.7 * al); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 66, 0, TAU); ctx.stroke(); }
        ctx.restore();
      },
      top(e, ctx, w) {
        if (look !== 'a' && look !== 'c') return;
        const T = (w && w.time) || e.t, al = Math.min(1, e.t * 4, (k.dur - e.t) * 3), h = p.height || 104;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
        for (let i = 0; i < 4; i++) { const q = T * 3 + i * TAU / 4, x = p.x + Math.cos(q) * 54, y = p.y - h * 0.45 + Math.sin(q) * 18; glow(ctx, x, y, look === 'c' ? 14 : 11, look === 'c' ? PEARL : AQUA, 0.85 * al); }
        ctx.restore();
      } });
    return { tgt };
  } },

  huojun_ult: { cast(world, p, aim) {
    const b = S(p).ult, look = SURGE[b.style] || SURGE.a, a = aim.angle;
    const ux = Math.cos(a), uy = Math.sin(a), x0 = p.x, y0 = p.y, L = b.len, W = b.width;
    const run = { hit: [] }, hitT = new Set();
    floatLabel(world, p, 'TIDAL SURGE', AQUA); shout(p, 'surge', 1, 2, true);
    p.casting = Math.max(p.casting || 0, 0.4); p.facing = ux >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.5;
    const m = handPos(p, a);
    muzzleFx(world, m.x, m.y - m.z, a, AQUA, 1.6); world.camera.kick(-ux, -uy, 6); world.shake(5, 0.2);
    sfx(world, 'arrow', p.x, { pitch: 0.5, vol: 1 }); sfx(world, 'blessing', p.x, { pitch: 0.6, vol: 0.5 });
    return spawnEffect(world, { x: x0, y: y0, life: b.travel + 0.6, topLayer: true, data: run, update(e, w) {
      const front = L * Math.min(1, e.t / b.travel);
      for (const f of areaFoesOf(w, p)) {
        if (hitT.has(f)) continue;
        const rx = f.x - x0, ry = f.y - y0, along = rx * ux + ry * uy, side = Math.abs(-rx * uy + ry * ux);
        if (along < -20 || along > front || side > W / 2 + (f.r || 0)) continue;
        hitT.add(f);
        const d = dealDamage(w, f, b.dmg, { source: p, kind: 'water', dmgType: 'physical', isUlt: true, knockback: b.knockback, kx: ux, ky: uy, color: AQUA, aoe: true });
        run.hit.push(typeof d === 'number' ? d : 0);
        if (d > 0) for (let i = 0; i < b.wet; i++) addEffect(f, 'wet', p);
        splash(w, f.x, hy(f), 1.2);
      }
    }, render(e, ctx, w) {
      const T = (w && w.time) || e.t, front = L * Math.min(1, e.t / b.travel), al = e.t > b.travel ? Math.max(0, 1 - (e.t - b.travel) / 0.6) : 1;
      look.draw(ctx, x0, y0 - 40, ux, uy, front, L, W, al, T);
    }, lights(e, Lt) { const front = L * Math.min(1, e.t / b.travel); Lt.add(x0 + ux * front, y0 + uy * front - 40, 260, { color: AQUA, intensity: 0.5, glow: 0.3 }); } });
  } },
};
