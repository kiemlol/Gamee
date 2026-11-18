// ZHANG JIAO (C040, class mage, code AD; MyTeam Warlords 2026-10-24). Art = design c040_zhangjiao #2 (install_zj_hero.py).
// User kit: "สกิลเตียวก๊ก ปล่อยสายฟ้าฟาดเป็นกลุ่ม เรืองแสง อัลติเป็นสภาพอากาศฟ้าผ่า ที่ไม่เหมือนกับขงเบ้งและทับกับขงเบ้งหรือบังทอง
// โดนหมู่ไฟฟ้าช็อต ถ้าติดชา จะเดินช้าลง 20%".
//   zhangjiao_basic  Talisman Spark   a small golden talisman spark (SparkBolt look) -> dmg; it SHOCKS the foe it hits.
//   zhangjiao_skill  Yellow Heaven Thunder  up to `bolts` foes around the aim point (r, <= reach) are struck at once by
//                                    glowing golden pillars of lightning (dmg each, isSkill) + one big bolt on the centre (hitR);
//                                    the pillars glow on the ground for a moment. Every foe hit is SHOCKED.
//   zhangjiao_ult    Tempest of the Yellow Sky  turns the WEATHER into a golden thunder sky (weather.js yellowSky) for `dur` s, like
//                                    Zhuge Liang's east wind / Pang Tong's ember storm, and REPLACES them (one team storm at a time:
//                                    world._yellowSky with cutStorms both ways). Every `tick` s a golden bolt strikes EVERY foe in the
//                                    room for matkDmg x his M.ATK (magic, ignores DEF / M.DEF) and SHOCKS it. Recast refreshes it.
// On every skill / ult cast a glowing YIN-YANG sigil turns under him (user: "ตอนกดใช้ให้มีแสงเรืองๆเป็นรูปหยินหยางด้วย").
// SHOCK (ชา): applyStatus slow `shock.slow` (20 % slower) for `shock.dur` s + a crackle of sparks on the foe (_zjShockUntil).
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, applyStatus, weatherDmg, areaFoe } from './combat.js';
import { rng } from '../core/math.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { cutStorms, cutRivalStorms } from './abilities_v10.js';
import { yellowSky } from './weather.js';

const TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const sideKey = (p) => (p._side === 'red' || p.team === 'red' ? 'red' : 'blue');   // one Yellow Sky per side (like abilities_v10.js)
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
const foes = (w, p) => targetsFor(w, p.team || 'player').filter(live);
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const foesA = (w, p) => targetsFor(w, p.team || 'player').filter(liveA);
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important); }
const inEllipse = (t, x, y, r) => { const R = r + (t.r || 0), ex = (t.x - x) / R, ey = (t.y - y) / (R * SQ); return ex * ex + ey * ey <= 1; };

/** ชา: 20 % slower for a while + sparks crackling on the foe. */
export function shock(w, p, t) {
  const sh = p.hero.stats.shock, F = p.hero.fx;
  if (!live(t)) return;
  applyStatus(t, { slow: { amt: sh.slow, dur: sh.dur }, source: p });
  const fresh = !(t._zjShockUntil > w.time);
  t._zjShockUntil = w.time + sh.dur;
  if (!fresh) return;
  spawnEffect(w, { x: t.x, y: t.y, life: sh.dur + 0.2, update(e) { if (!live(t) || !(t._zjShockUntil > w.time)) { e.t = e.life; return; } e.x = t.x; e.y = t.y;
    if (Math.random() < 0.35) w.particles.emit('spark', t.x + rng.range(-18, 18), hy(t) + rng.range(-25, 25), { n: 1, colors: ['#ffffff', F.main, F.alt] }); },
    top(e, ctx) {
      if (!live(t)) return;
      const h = t.height || 80, k = 0.6 + 0.4 * Math.sin(e.t * 30);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, t.x, hy(t), h * 0.55, F.main, 0.22 * k);
      ctx.strokeStyle = rgba(F.core, 0.85 * k); ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {   // little jagged arcs around the body
        const a = e.t * 9 + i * 2.1, r = h * 0.35;
        let x = t.x + Math.cos(a) * r, y = hy(t) + Math.sin(a) * r * 0.8;
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let j = 0; j < 3; j++) { x += rng.range(-9, 9); y += rng.range(4, 10); ctx.lineTo(x, y); }
        ctx.stroke();
      }
      ctx.restore();
    } });
}

/** A golden lightning pillar from the sky onto (x, y): two jagged bolts, a light, a ring and sparks. */
function pillar(w, x, y, F, big = 1) {
  const sx = x + rng.range(-40, 40);
  w.fx.lightning(sx, y - 560, x, y - 6, F.main, 0.28);
  w.fx.lightning(sx + rng.range(-16, 16), y - 520, x + rng.range(-8, 8), y - 4, F.core, 0.2);
  w.fx.light(x, y - 40, 230 * big, F.main, 0.3, 1.2);
  w.fx.ring(x, y, 8, 60 * big, F.alt, 0.28, 5);
  w.particles.burst('spark', x, y - 10, 10, { colors: ['#ffffff', F.main, F.alt], speed: 1.3 });
}
/** The glowing ground mark a pillar leaves (fades over `life` s). */
function scorch(w, x, y, r, F, life = 0.7) {
  spawnEffect(w, { x, y, life, ground(e, ctx) {
    const k = 1 - e.t / e.life;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.scale(1, SQ);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, rgba(F.core, 0.55 * k)); g.addColorStop(0.5, rgba(F.main, 0.4 * k)); g.addColorStop(1, rgba(F.main, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.restore();
  } });
}

class TalismanSpark extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, F = this.fxp;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    this._trail((tx, ty, k) => { ctx.fillStyle = rgba(F.main, 0.4 * k); ctx.beginPath(); ctx.arc(tx, ty, 5 * k + 1.5, 0, TAU); ctx.fill(); });
    glow(ctx, x, y, 42, F.main, 0.65); glow(ctx, x, y, 16, F.core, 0.85);
    ctx.restore();
    // the paper talisman itself (a tiny yellow slip with a red mark) spinning in the spark
    ctx.save(); ctx.translate(x, y); ctx.rotate(this.age * 14);
    ctx.fillStyle = '#ffe9a0'; ctx.fillRect(-4, -8, 8, 16); ctx.fillStyle = '#c0301a'; ctx.fillRect(-1.5, -5, 3, 10);
    ctx.restore();
  }
}

export const ABILITIES_ZHANGJIAO = {
  zhangjiao_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, m = handPos(p, aim.angle);
    const pr = new TalismanSpark({ x: m.x, y: m.y, z: m.z, angle: aim.angle, team: 'player', source: p, speed: b.speed, dmg: b.dmg, pierce: 0,
      kind: 'lightning', life: b.range / b.speed, radius: 12, glow: 90, color: F.main,
      onHit(w, t, q) {
        impactFx(w, q.x, q.y - q.z, F.main, 0.7);
        w.particles.burst('spark', q.x, q.y - q.z, 6, { colors: ['#ffffff', F.main, F.alt], speed: 1 });
        shock(w, p, t);
      } });
    pr.fxp = F; world.add(pr);
    muzzleFx(world, m.x, m.y - m.z, aim.angle, F.main, 0.6);
    sfx(world, 'holy', p.x, { vol: 0.28, pitch: 1.8 + Math.random() * 0.2 });
    return pr;
  } },

  zhangjiao_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, h = p.height || 108;
    let ax = aim.x != null ? aim.x : p.x + Math.cos(aim.angle) * 300, ay = aim.y != null ? aim.y : p.y + Math.sin(aim.angle) * 300;
    const dx = ax - p.x, dy = ay - p.y, dl = Math.hypot(dx, dy);
    if (dl > b.reach) { ax = p.x + dx / dl * b.reach; ay = p.y + dy / dl * b.reach; }
    const group = foes(world, p).filter((t) => inEllipse(t, ax, ay, b.r)).sort((u, v) => Math.hypot(u.x - ax, u.y - ay) - Math.hypot(v.x - ax, v.y - ay)).slice(0, b.bolts);
    p.casting = Math.max(p.casting || 0, 0.25); p.poseF = 3; p.poseT = 0.45;
    floatLabel(world, p, 'YELLOW HEAVEN THUNDER', F.alt); shout(p, 'thunder', 0.7, 1.5, true);
    world.fx.light(p.x, p.y - h * 0.9, 260, F.main, 0.4, 0.9);
    glowStaff(world, p, F, 0.5); yinYang(world, p, F, 1, 0.9);
    const run = { hits: 0, dealt: 0 };
    spawnEffect(world, { x: ax, y: ay, life: 0.12 + group.length * b.stagger + 0.1, data: { i: -1, tick: 0.12 }, update(e, w, dt) {
      const d = e.data;
      d.tick -= dt;
      while (d.tick <= 0 && d.i < group.length) {
        d.tick += b.stagger;
        if (d.i < 0) {   // the big centre bolt first
          pillar(w, ax, ay, F, 1.4); scorch(w, ax, ay, b.hitR * 1.3, F, 0.9);
          for (const t of foesA(w, p)) if (inEllipse(t, ax, ay, b.hitR)) { run.dealt += dealDamage(w, t, b.dmg, { source: p, kind: 'lightning', isSkill: true, color: F.main, from: { x: ax, y: ay }, aoe: true }) || 0; run.hits++; shock(w, p, t); }
          w.shake(5, 0.15); sfx(w, 'thunder', ax, { vol: 0.55, pitch: 1.0 });
        } else {
          const t = group[d.i];
          if (live(t)) {
            pillar(w, t.x, t.y, F, 1); scorch(w, t.x, t.y, 70, F, 0.7);
            run.dealt += dealDamage(w, t, b.dmg, { source: p, kind: 'lightning', isSkill: true, color: F.main, from: { x: ax, y: ay } }) || 0; run.hits++;
            shock(w, p, t);
            sfx(w, 'thunder', t.x, { vol: 0.3, pitch: 1.2 + d.i * 0.06 });
          }
        }
        d.i++;
      }
    } });
    return run;
  } },

  zhangjiao_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx, h = p.height || 108, key = sideKey(p);
    const reg = world._yellowSky || (world._yellowSky = {});
    p.casting = Math.max(p.casting || 0, 0.4); p.poseF = 2; p.poseT = 0.6;
    floatLabel(world, p, 'TEMPEST OF THE YELLOW SKY', F.alt); shout(p, 'tempest', 1, 2.2, true);
    cutRivalStorms(world, p);   // one team storm at a time: the Yellow Sky ends the east wind / embers
    yellowSky(world, b.dur);
    yinYang(world, p, F, 1.6, 1.4); glowStaff(world, p, F, 1.0);
    world.fx.flashScreen('#ffe9a0', 0.25, 0.4);
    world.fx.ring(p.x, p.y, 20, 340, F.main, 0.6, 8);
    world.particles.burst('holy', p.x, p.y - h * 0.6, 20, { r: 40, colors: ['#ffffff', F.alt, F.main] });
    world.shake(6, 0.3);
    sfx(world, 'portal', p.x, { pitch: 0.7, vol: 0.6 }); sfx(world, 'thunder', p.x, { vol: 0.7, pitch: 0.8 });
    const cur = reg[key];
    if (cur && !cur.dead && cur.data.left > 0) {   // recast: refresh the sky (timer + numbers), never a second one
      const d = cur.data; d.src = p; d.b = b; d.left = b.dur; d.refreshed = (d.refreshed || 0) + 1;
      return cur;
    }
    reg[key] = spawnEffect(world, { x: p.x, y: p.y, life: 1e9, topLayer: true, data: { src: p, b, left: b.dur, tick: b.first, ticks: 0, hits: 0, fade: 0, foes: [] }, update(e, w, dt) {
      const d = e.data, B = d.b, src = d.src;
      d.left -= dt; d.tick -= dt;
      const on = d.left > -dt * 0.5;
      d.fade = Math.max(0, Math.min(1, d.fade + (on ? dt / 0.6 : -dt / 1.5)));
      if (!on) { d.foes.length = 0; if (d.fade <= 0) { e.t = e.life; if (reg[key] === e) reg[key] = null; } return; }
      if (d.tick > dt * 0.5) return;
      d.tick += B.tick; d.ticks++;
      // lightning strikes EVERY foe in the room: golden pillars, magic damage (ignores DEF / M.DEF), everyone SHOCKED
      const dmg = weatherDmg(src);   // weather: INT/2, pierces armour
      const list = foesA(w, src); d.foes = list;
      for (const t of list) {
        pillar(w, t.x, t.y, F, 0.8);
        if (dealDamage(w, t, dmg, { source: src, kind: 'lightning', dmgType: 'magic', isUlt: true, ignoreDef: true, flatPower: true, crit: false, weather: true, color: F.main, flash: 0.14, aoe: true }) > 0) d.hits++;
        shock(w, src, t);
      }
      sfx(w, 'thunder', src.x, { vol: 0.6, pitch: 0.9 + Math.random() * 0.3 });
      w.shake(4, 0.18);
    } });
    return reg[key];
  } },
};

/** The yin-yang staff head flares gold while he calls the thunder. */
function glowStaff(w, p, F, dur) {
  spawnEffect(w, { x: p.x, y: p.y, life: dur, update(e) { e.x = p.x; e.y = p.y; }, top(e, ctx) {
    const m = handPos(p, p.facing > 0 ? -0.6 : Math.PI + 0.6), k = 1 - e.t / e.life;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.x, m.y - m.z - 50, 70, F.main, 0.8 * k); glow(ctx, m.x, m.y - m.z - 50, 26, F.core, 0.9 * k);
    ctx.restore();
  } });
}

/** The glowing YIN-YANG sigil: a big golden yin-yang turning on the ground under him (gold / white halves, the two dots,
 *  a ring of light) and a small one flaring over the staff head; size k, `life` s. */
function yinYang(w, p, F, k, life) {
  const R = 120 * k;
  const draw = (ctx, x, y, r, a, rot, flat) => {
    ctx.save(); ctx.translate(x, y); if (flat) ctx.scale(1, SQ); ctx.rotate(rot);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 0, 0, r * 1.7, F.main, 0.5 * a);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = rgba('#2a1c40', 0.7 * a); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();   // the dark (yin) disc
    ctx.beginPath();   // the gold (yang) half with its S-curve
    ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); ctx.arc(0, r / 2, r / 2, Math.PI / 2, -Math.PI / 2, true); ctx.arc(0, -r / 2, r / 2, Math.PI / 2, -Math.PI / 2, false);
    ctx.fillStyle = rgba(F.main, 0.85 * a); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba(F.alt, 0.35 * a); ctx.fill();   // the gold half glows
    ctx.fillStyle = rgba(F.alt, 0.95 * a); ctx.beginPath(); ctx.arc(0, r / 2, r * 0.15, 0, TAU); ctx.fill();     // the bright dot in the dark half
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = rgba('#2a1c40', 0.85 * a); ctx.beginPath(); ctx.arc(0, -r / 2, r * 0.15, 0, TAU); ctx.fill();   // the dark dot in the gold half
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(F.alt, 0.95 * a); ctx.lineWidth = Math.max(2, r * 0.07);
    ctx.beginPath(); ctx.arc(0, 0, r * 1.02, 0, TAU); ctx.stroke();   // a ring of light around it
    ctx.strokeStyle = rgba(F.main, 0.6 * a); ctx.lineWidth = Math.max(1.5, r * 0.03);
    ctx.beginPath(); ctx.arc(0, 0, r * 1.2, 0, TAU); ctx.stroke();
    ctx.restore();
  };
  spawnEffect(w, { x: p.x, y: p.y, life, update(e) { e.x = p.x; e.y = p.y; }, ground(e, ctx) {
    const a = Math.min(1, e.t / 0.15) * Math.min(1, (e.life - e.t) / 0.35), s = 0.7 + 0.3 * Math.min(1, e.t / 0.25);
    draw(ctx, p.x, p.y, R * s, a, e.t * 2.4, true);
  }, top(e, ctx) {
    const a = Math.min(1, e.t / 0.1) * Math.min(1, (e.life - e.t) / 0.3), m = handPos(p, p.facing > 0 ? -0.6 : Math.PI + 0.6);
    draw(ctx, m.x, m.y - m.z - 60, 34 * k, a, -e.t * 4, false);
  }, lights(e, L) { L.add(p.x, p.y - 30, R * 2, { color: F.main, intensity: 0.5, glow: 0.4 }); } });
}
