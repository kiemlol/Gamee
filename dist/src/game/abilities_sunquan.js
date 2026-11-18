// SUN QUAN (C021, class swordman, code SW; MyTeam Warlords 2026-10-25). Art = c021_sunquan #4 (assets/src/c021_sunquan/install_sq_hero.py).
// User kit: "สกิลปล่อยเสือพุ่งโจมตี เหมือนสกิลมังกรกวนอู อัลติ เพิ่มพลังป้องกันกายภาพ 30% Block+20 heal 1% ทุกๆ 2 วิ นาน 10 วิ
//            ให้ทำสกิลให้เลือก 5 สกิล / มีสัตว์เลี้ยงเป็นเสือโคร่งตัวเล็ก".
//   basic          swordman_basic, his own basic stats
//   sunquan_skill  Tiger of Wu         like Guan Yu's Green Dragon Wave: a glowing spirit TIGER (painted sprite skills/sunquan_tiger_N,
//                                      assets/src/c021_sunquan/tiger/cut_tiger.py) charges forward `range` px, width `width`, piercing every
//                                      foe on the way: dmg + knockback
//   sunquan_ult    Lord of the Southland he and every ally within r: +`def` (30%) PHYSICAL DEF (combat.js _sqDef), +`block` (20) Block
//                                      (mtw_hit.js _sqBlock) and `healPct` (1%) of max HP every `every` (2) s, for `dur` (10) s
//   pet            Hu (royaltiger)     his little royal tiger cub (pets/sq_tiger_0..4): fights beside him, takes `share` of his damage and
//                                      pounces on the nearest foe every pounceCd s (pounceStun s stun) - the kit passive (memory: pet = kit passive)
// Looks (user: "ทำสกิลให้เลือก 5 สกิล"): stats.skill.style / stats.ult.style
//   skill  a  Flame Tiger      sprite 1: a fire tiger, ember trail, a burning claw slash on each hit
//          b  Golden Tiger     sprite 2: a royal gold tiger, gold light trail and gold coins of light
//          c  Thunder Tiger    sprite 3: a white tiger crackling with blue lightning, sparks on the hit
//          d  River Tiger      sprite 4: a jade water tiger, spray and splash rings
//          e  Crimson Spirit   sprite 5: a ghostly crimson tiger with gold afterimages
//   ult    a  Tiger Banner     a red-gold Wu banner over him, gold rings on the allies
//          b  Golden Shield    a gold tiger-crest shield glows in front of every buffed ally
//          c  Southland Dome   a red-gold dome with rising green healing sparkles
//          d  Tiger Spirits    a small glowing gold tiger head circles each ally
//          e  River Aura       Wu-blue river rings flow round each ally
import { spawnEffect } from './entity.js';
import { hitLine, heal } from './combat.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { impactFx, sfx, floatLabel, slashFx } from './abilities_fx.js';
import { COMPANION_KINDS } from './companion.js';
import { PupCompanion } from './abilities_merchant_job.js';
import { rng } from '../core/math.js';

// ---------------------------------------------------------------- Hu, his royal tiger cub (the kit passive). Same rules as Jiang Qin's cub.
class RoyalTigerCompanion extends PupCompanion {
  constructor(owner, def) {
    super(owner, def);
    this.pup = 'sq_tiger'; this.companionId = 'royaltiger'; this.yipText = 'RAWR!'; this.yipCd = 3;
  }
  update(dt, world) {
    const d = this.def; d.yipCd = d.pounceCd; d.yipR = d.pounceR; d.yipStun = d.pounceStun;
    super.update(dt, world);
  }
}
COMPANION_KINDS.royaltiger = (owner, def) => new RoyalTigerCompanion(owner, def);

const TAU = Math.PI * 2, SQ = 0.5;
const RED = '#ff3a2a', GOLD = '#ffd25a', WHITE = '#ffffff', EMBER = '#ff8a2a', SKY = '#7ac8ff', JADE = '#3ae8c8', CRIMSON = '#ff2a4a', HEAL = '#7aff9a', WU = '#3a8aff';
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
function neon(ctx, c = GOLD) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}

// ---------------------------------------------------------------- skill looks: sprite n + colours + trail / hit extras
const TIGER_PX = 200, TIGER_H = 150;
const TIGER = {
  a: { n: 1, c: EMBER, c2: RED, trail(w, x, y) { w.particles.emit('ember', x, y, { n: 2, size: 1.1 }); } },
  b: { n: 2, c: GOLD, c2: '#fff4c0', trail(w, x, y) { w.particles.emit('holy', x, y, { n: 1, colors: [GOLD, WHITE], size: 1 }); } },
  c: { n: 3, c: SKY, c2: WHITE, trail(w, x, y) { if (rng.next() < 0.5) w.particles.emit('spark', x, y, { n: 2, colors: [WHITE, SKY], size: 1 }); } },
  d: { n: 4, c: JADE, c2: '#c8fff4', trail(w, x, y) { w.particles.emit('magic', x, y, { n: 1, colors: [JADE, WHITE], size: 1 }); } },
  e: { n: 5, c: CRIMSON, c2: GOLD, trail(w, x, y) { w.particles.emit('magic', x, y, { n: 1, colors: [CRIMSON, GOLD], size: 0.9 }); } },
};
function tigerRush(world, p, a, b, L) {
  const ca = Math.cos(a), sa = Math.sin(a), x0 = p.x + ca * 40, y0 = p.y + sa * 30;
  const life = b.range / b.speed + 0.25, Z = 60, d = ca >= 0 ? 1 : -1, hits = new Set(), run = { hits: 0, hit: hits };
  const run2 = (t) => Math.min(b.range, b.speed * t), tr = [];
  world.fx.light(x0, y0 - Z, 280, L.c, 0.4, 0.9);
  spawnEffect(world, { x: x0, y: y0, life, topLayer: true, data: { px: x0, py: y0, sp: 0 }, update(e, w, dt) {
    const D = e.data, k = run2(e.t), nx = x0 + ca * k, ny = y0 + sa * k * 0.92;
    if (e.t * b.speed <= b.range + 1) {
      const hs = hitLine(w, p, D.px, D.py, nx, ny, b.width, b.dmg, { exclude: hits, kind: 'phys', knockback: b.knockback, isSkill: true, color: L.c });
      for (const t of hs) {
        run.hits++; const ty = t.y - (t.height || 80) * 0.5;
        impactFx(w, t.x, ty, L.c, 1.2); w.particles.burst('hit', t.x, ty, 8, { colors: [L.c, WHITE, L.c2], speed: 1.2 });
        slashFx(w, t.x, ty, a + 0.6, 90, 1.6, L.c, WHITE, { dur: 0.2, width: 0.3, edge: L.c2, sparks: false });   // claw marks
        if (L === TIGER.d) w.fx.ring(t.x, t.y, 10, 80, JADE, 0.3, 5);
      }
      if (hs.length) { w.hitstop(0.025); w.camera.kick(ca, sa, 4); }
    }
    D.px = nx; D.py = ny; e.x = nx; e.y = ny;
    tr.push([nx, ny]); if (tr.length > 10) tr.shift();
    D.sp -= dt; if (D.sp <= 0) { D.sp = 0.03; L.trail(w, nx - ca * 60, ny - Z + (Math.random() - 0.5) * 40); }
  }, render(e, ctx) {
    const fade = e.t < life - 0.25 ? 1 : Math.max(0, (life - e.t) / 0.25), bob = Math.sin(e.t * 22) * 5, rot = sa * 0.25;
    const k = Math.min(1, e.t * 6);   // grows out of the sword
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba(L.c, 0.16 * fade); ctx.beginPath(); ctx.ellipse(e.x - ca * 40, e.y, b.width * 0.6, b.width * 0.22, 0, 0, TAU); ctx.fill();
    for (let j = 0; j < tr.length - 1; j += 2) { const q = (j + 1) / tr.length; drawSprite(ctx, `skills/sunquan_tiger_${L.n}`, tr[j][0], tr[j][1] - Z, { raw: true, scale: TIGER_H * k / TIGER_PX, ax: 0.5, ay: 0.55, flip: d < 0, rot, alpha: 0.28 * q * fade }); }
    glow(ctx, e.x, e.y - Z, TIGER_H * 0.75, L.c, 0.5 * fade);
    ctx.globalCompositeOperation = 'source-over';
    drawSprite(ctx, `skills/sunquan_tiger_${L.n}`, e.x, e.y - Z + bob, { raw: true, scale: TIGER_H * k / TIGER_PX, ax: 0.5, ay: 0.55, flip: d < 0, rot, alpha: fade });
    ctx.globalCompositeOperation = 'lighter';
    drawSprite(ctx, `skills/sunquan_tiger_${L.n}`, e.x, e.y - Z + bob, { raw: true, scale: TIGER_H * k / TIGER_PX, ax: 0.5, ay: 0.55, flip: d < 0, rot, alpha: 0.3 * fade });
    ctx.restore();
  }, lights(e, Lt) { Lt.add(e.data.px, e.data.py - 50, 300, { color: L.c, intensity: 0.8, glow: 0.4 }); } });
  return run;
}

// ---------------------------------------------------------------- ult looks: the aura on one buffed hero q (a = fade, T = time)
const SOUTH = {
  a(ctx, q, a, T) {   // Tiger Banner (rings on the allies; the banner itself is drawn over Sun Quan)
    ctx.save(); ctx.translate(q.x, q.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, GOLD);
    ctx.strokeStyle = rgba(GOLD, (0.6 + 0.3 * Math.sin(T * 5)) * a); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 44, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(RED, 0.7 * a); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 54, T, T + 4); ctx.stroke(); ctx.restore();
  },
  b(ctx, q, a, T) {   // Golden Shield
    const x = q.x + (q.facing || 1) * 30, y = q.y - (q.height || 90) * 0.5;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, GOLD); glow(ctx, x, y, 34, GOLD, 0.45 * a);
    ctx.fillStyle = rgba('#ffb03a', 0.55 * a); ctx.strokeStyle = rgba(GOLD, 0.95 * a); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y - 26); ctx.lineTo(x + 18, y - 16); ctx.lineTo(x + 16, y + 10); ctx.lineTo(x, y + 26); ctx.lineTo(x - 16, y + 10); ctx.lineTo(x - 18, y - 16); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = rgba(RED, 0.9 * a); ctx.beginPath(); ctx.arc(x, y, 7, 0, TAU); ctx.fill(); ctx.restore();
  },
  c(ctx, q, a, T) {   // Southland Dome
    const h = (q.height || 90) * 0.75;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, GOLD);
    ctx.strokeStyle = rgba(RED, 0.6 * a); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(q.x, q.y - h * 0.55, h * 0.7, h, 0, Math.PI, TAU); ctx.stroke();
    for (let i = 0; i < 5; i++) { const u = (T * 0.8 + i / 5) % 1; glow(ctx, q.x + Math.sin(i * 2.7) * 28, q.y - u * 100, 5 * (1 - u) + 2, HEAL, 0.9 * a * (1 - u)); }
    ctx.restore();
  },
  d(ctx, q, a, T) {   // Tiger Spirits
    const r = T * 2.4, x = q.x + Math.cos(r) * 44, y = q.y - 40 + Math.sin(r) * 16, d = -Math.sin(r) >= 0 ? 1 : -1;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 26, GOLD, 0.5 * a);
    drawSprite(ctx, 'skills/sunquan_tiger_2', x, y, { raw: true, scale: 46 / TIGER_PX, ax: 0.5, ay: 0.55, flip: d < 0, alpha: 0.9 * a }); ctx.restore();
  },
  e(ctx, q, a, T) {   // River Aura
    ctx.save(); ctx.translate(q.x, q.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, WU);
    for (let k = 0; k < 3; k++) { const u = (T * 0.7 + k / 3) % 1; ctx.strokeStyle = rgba(k % 2 ? WHITE : WU, 0.8 * a * (1 - u)); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 24 + u * 40, 0, TAU); ctx.stroke(); }
    ctx.restore();
  },
};
function banner(ctx, p, a, T) {   // the red-gold Wu tiger banner over Sun Quan (look a)
  const x = p.x - (p.facing || 1) * 34, top = p.y - (p.height || 100) - 70;
  ctx.save(); neon(ctx, GOLD);
  ctx.strokeStyle = rgba('#6a3a1a', a); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, p.y - 20); ctx.lineTo(x, top); ctx.stroke();
  ctx.fillStyle = rgba(RED, 0.95 * a); ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + 46, top + 4 + Math.sin(T * 4) * 3); ctx.lineTo(x + 44, top + 56 + Math.sin(T * 4 + 1) * 3); ctx.lineTo(x, top + 52); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(GOLD, a); ctx.lineWidth = 2; ctx.stroke();
  drawSprite(ctx, 'skills/sunquan_tiger_2', x + 22, top + 30, { raw: true, scale: 34 / TIGER_PX, ax: 0.5, ay: 0.5, alpha: a });
  ctx.restore();
}

export const ABILITIES_SUNQUAN = {
  sunquan_skill: { cast(world, p, aim) {
    const b = S(p).skill, L = TIGER[b.style] || TIGER.a, a = aim.angle;
    p.poseF = 3; p.poseT = Math.max(p.poseT || 0, 0.3); p.facing = Math.cos(a) >= 0 ? 1 : -1;
    floatLabel(world, p, 'TIGER OF WU', L.c); shout(p, 'tiger', 0.6, 1.4);
    slashFx(world, p.x, p.y - (p.height || 100) * 0.5, a, 160, 2.4, L.c, WHITE, { dur: 0.28, width: 0.4, edge: L.c2 });
    world.shake(5, 0.16);
    sfx(world, 'slash', p.x, { pitch: 0.8, vol: 0.8 }); sfx(world, 'boss_roar', p.x, { pitch: 1.4, vol: 0.5 });
    return tigerRush(world, p, a, b, L);
  } },

  sunquan_ult: { cast(world, p) {
    const b = S(p).ult, look = SOUTH[b.style] ? b.style : 'a', until = world.time + b.dur;
    const team = world.players.filter((q) => !gone(q) && (q.team || 'player') === (p.team || 'player') && Math.hypot(q.x - p.x, q.y - p.y) <= b.r);
    for (const q of team) { q._sqDef = b.def; q._sqBlock = b.block; q._sqUntil = until; floatLabel(world, q, `DEF +${Math.round(b.def * 100)}%  BLOCK +${b.block}`, GOLD); }
    floatLabel(world, p, 'LORD OF THE SOUTHLAND', RED); shout(p, 'lord', 1, 2, true);
    p.poseF = 3; p.poseT = 0.5;
    world.fx.ring(p.x, p.y, 20, b.r, GOLD, 0.55, 12); world.fx.ring(p.x, p.y, 10, b.r * 0.6, RED, 0.4, 6);
    world.particles.burst('holy', p.x, p.y - 50, 26, { r: 50, colors: [WHITE, GOLD, RED] });
    sfx(world, 'blessing', p.x, { pitch: 0.9, vol: 0.7 }); sfx(world, 'boss_roar', p.x, { pitch: 1.6, vol: 0.35 });
    const run = { team, healed: 0, ticks: 0 };
    let next = b.every;
    return spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, data: run, update(e, w) {
      e.x = p.x; e.y = p.y;
      while (e.t >= next && next <= b.dur + 1e-6) {
        next += b.every; run.ticks++;
        for (const q of team) if (!gone(q) && q._sqUntil > w.time && q.hp < q.maxHp) {
          const amt = q.maxHp * b.healPct; heal(w, q, amt, p); run.healed += amt;
          w.particles.burst('holy', q.x, q.y - 40, 5, { r: 20, colors: [HEAL, WHITE] });
        }
      }
    }, top(e, ctx, w) {
      const a = Math.min(1, e.t * 4, (b.dur - e.t) * 2), T = (w && w.time) || e.t;
      for (const q of team) if (!gone(q) && q._sqUntil > w.time) SOUTH[look](ctx, q, a, T);
      if (look === 'a' && !gone(p)) banner(ctx, p, a, T);
    }, lights(e, Lt) { Lt.add(p.x, p.y - 50, 220, { color: GOLD, intensity: 0.4, glow: 0.3 }); } });
  } },
};
