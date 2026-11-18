// ZHOU TAI (C023, class swordman, code SW; MyTeam Warlords 2026-10-25). Art = c023_zhoutai #1 (assets/src/c023_zhoutai/install_zt_hero.py).
// User kit: "สกิลบัฟเพิ่ม Critical+50 12 วิ อัลติ หายตัวได้ ไม่โดยสกิลกายภาพหรือเวท แต่โดนสกิลเวทหมู่ลงพื้น ถ้าโดนจะเผยตัว
//            พลังโจมตีกายภาพ,เดินเร็วขึ้น,ความเร็วในการโจมตี+15% ทำสกิลสวยๆ".
//   basic          swordman_basic, his own basic stats
//   zhoutai_skill  Keen Edge     for `dur` (12) s: +`crit` (50) Critical points (combat.js _ztCrit / _ztCritUntil)
//   zhoutai_ult    Shadow Guard  for `dur` s he VANISHES (drawn see-through): the same stealth flags as Wei Yan's Shadow Raid
//                                (vanishT + untargetable + _wyHide / _wyReveal): monsters and enemy bots lose him, weapon hits /
//                                projectiles / targeted spells pass; ground AoE MAGIC still lands and REVEALS him at once
//                                (combat.js). For the whole `dur`, revealed or not: +`atk` (15%) PHYSICAL damage (_ztAtk),
//                                +`speed` (15%) move speed and +`aspd` (15%) attack speed (buffs.speed / buffs.aspd)
// Looks (stats.skill.style / stats.ult.style, 3 each)
//   skill  = an AURA (user 2026-10-26: "vfx สกิลไม่สวยเปลี่ยนให้หน่อย ขอเป็นออร่าแทน"): flickering tongues of light rise all around
//            his body behind the sprite, a soft body glow, a glowing pool + turning ring at his feet, sparks drifting up
//          a  Golden Aura    gold / pale-gold        b  Crimson Aura  red / orange        c  Silver Aura   ice-blue / white
//   ult    a  Violet Smoke   violet smoke curls off him, violet afterimages
//          b  Ink Shadow     black ink-wash wisps and dark afterimages with a red edge
//          c  Moon Ghost     pale moonlight shimmer, silver afterimages and drifting motes
import { spawnEffect } from './entity.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5;
const GOLD = '#ffd25a', WHITE = '#ffffff', RED = '#ff3a3a', SILVER = '#dfe8ff', VIOLET = '#9a7aff', INK = '#2a2030', MOON = '#c8d8ff';
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 18; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
function buff(p, key, v, t) {
  const B = p.buffs && p.buffs[key];
  if (!B) return;
  B.v = Math.max(B.t > 0 ? B.v : 0, v); B.t = Math.max(B.t, t);
}

// ---------------------------------------------------------------- Keen Edge aura looks: c = main, c2 = bright rim, c3 = core
const AURA = { a: { c: '#ffb81a', c2: '#ffe87a', c3: WHITE }, b: { c: '#ff2a2a', c2: '#ff9a5a', c3: '#ffe0c8' }, c: { c: '#6ab0ff', c2: '#dff0ff', c3: WHITE } };
/** Back layer (behind the sprite): tongues of light rising around the body outline + a body glow. */
function auraBack(ctx, p, L, k, T) {
  const h = p.height || 100, cx = p.x, by = p.y;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  glow(ctx, cx, by - h * 0.5, h * 1.15, L.c, 0.55 * k); glow(ctx, cx, by - h * 0.45, h * 0.6, L.c2, 0.35 * k);
  for (let i = 0; i < 22; i++) {   // flame-shaped tongues: born at the feet / sides, rise and thin out
    const u = (T * 1.25 + i * 0.137) % 1, side = (i % 2 ? 1 : -1) * (0.55 + 0.45 * ((i * 5) % 7) / 6);
    const x = cx + side * h * 0.42 * (1 - u * 0.5) + Math.sin(T * 7 + i) * 5, y = by - 4 - u * h * 1.35;
    const r = h * (0.15 + 0.07 * ((i * 3) % 4) / 3) * (1 - u * 0.55), a = Math.sin(u * Math.PI) * k;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r * 1.8);
    g.addColorStop(0, rgba(i % 3 ? L.c2 : L.c3, 0.9 * a)); g.addColorStop(0.5, rgba(L.c, 0.6 * a)); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r * 0.9, r * 1.9, side * 0.15, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
/** Ground: a glowing pool and a slowly turning dashed ring at his feet. */
function auraGround(ctx, p, L, k, T) {
  const pu = 0.8 + 0.2 * Math.sin(T * 5);
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 80);
  g.addColorStop(0, rgba(L.c2, 0.45 * k * pu)); g.addColorStop(0.6, rgba(L.c, 0.22 * k)); g.addColorStop(1, rgba(L.c, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 80, 0, TAU); ctx.fill();
  neon(ctx, L.c); ctx.strokeStyle = rgba(L.c2, 0.7 * k); ctx.lineWidth = 3; ctx.setLineDash([18, 12]); ctx.lineDashOffset = -T * 40;
  ctx.beginPath(); ctx.arc(0, 0, 58, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
}
/** Front: a thin rim of light hugging the body and sparks drifting up (kept faint so the face stays clear). */
function auraFront(ctx, p, L, k, T) {
  const h = p.height || 100;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) {
    const u = (T * 0.8 + i * 0.111) % 1, x = p.x + Math.sin(i * 2.3 + T) * h * 0.42, y = p.y - 10 - u * h * 1.25;
    glow(ctx, x, y, 9, i % 2 ? L.c2 : L.c3, 1 * k * Math.sin(u * Math.PI));
  }
  ctx.restore();
}
// ---------------------------------------------------------------- Shadow Guard looks: motes while hidden + afterimage colour
const SHADOW = {
  a: { after: VIOLET, mote(ctx, x, y, k) { glow(ctx, x, y, 7, VIOLET, 0.6 * k); } },
  b: { after: '#ff4a4a', mote(ctx, x, y, k) { ctx.fillStyle = rgba(INK, 0.6 * k); ctx.beginPath(); ctx.ellipse(x, y, 9, 5, 0.6, 0, TAU); ctx.fill(); glow(ctx, x, y, 4, RED, 0.4 * k); } },
  c: { after: MOON, mote(ctx, x, y, k) { glow(ctx, x, y, 6, MOON, 0.7 * k); } },
};

/** End the stealth only (the ATK / speed / ASPD buff keeps running). */
function reveal(world, p, quiet) {
  if (!p._wyHide) return;
  p._wyHide = false; p.vanishT = 0; p.untargetable = false;
  if (!quiet) {
    p._ztRevealed = (p._ztRevealed || 0) + 1;
    floatLabel(world, p, 'REVEALED!', '#ff8a6a');
    world.particles.burst('smoke', p.x, p.y - 40, 8, { r: 30 });
    world.fx.ring(p.x, p.y, 10, 80, '#ff8a6a', 0.25, 5);
  }
}

export const ABILITIES_ZHOUTAI = {
  zhoutai_skill: { cast(world, p) {
    const b = S(p).skill, L = AURA[b.style] || AURA.a;
    p._ztCrit = b.crit; p._ztCritUntil = world.time + b.dur;
    floatLabel(world, p, `KEEN EDGE  CRIT +${b.crit}`, GOLD); shout(p, 'edge', 0.7, 1.4);
    p.poseF = 3; p.poseT = 0.35;
    world.fx.ring(p.x, p.y, 10, 120, L.c, 0.35, 6); world.fx.light(p.x, p.y - 50, 260, L.c, 0.45, 0.6);
    world.particles.burst('spark', p.x, p.y - 50, 16, { colors: [WHITE, L.c2, L.c], speed: 1.3 });
    sfx(world, 'slash', p.x, { vol: 0.5, pitch: 1.4 }); sfx(world, 'holy', p.x, { vol: 0.35, pitch: 1.6 });
    const K = (e, w) => (p.vanishT > 0 || gone(p) ? 0 : Math.min(1, e.t * 5, (p._ztCritUntil - w.time) * 3)), TT = (e, w) => (w && w.time) || e.t;
    // the aura behind him (sortBias: drawn just before his sprite) + the light at his feet + sparks in front
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, sortBias: -2, update(e) { if (gone(p) || !(p._ztCritUntil > world.time)) e.t = e.life; e.x = p.x; e.y = p.y; },
      ground(e, ctx, w) { const k = K(e, w); if (k > 0.01) auraGround(ctx, p, L, k, TT(e, w)); },
      render(e, ctx, w) { const k = K(e, w); if (k > 0.01) auraBack(ctx, p, L, k, TT(e, w)); },
      lights(e, Lg) { if (!(p.vanishT > 0)) Lg.add(p.x, p.y - 50, 200, { color: L.c, intensity: 0.55, glow: 0.4 }); } });
    return spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, update(e) { if (gone(p) || !(p._ztCritUntil > world.time)) e.t = e.life; e.x = p.x; e.y = p.y; },
      top(e, ctx, w) { const k = K(e, w); if (k > 0.01) auraFront(ctx, p, L, k, TT(e, w)); } });
  } },

  zhoutai_ult: { cast(world, p) {
    const b = S(p).ult, L = SHADOW[b.style] || SHADOW.a, look = SHADOW[b.style] ? b.style : 'a';
    p._ztAtk = b.atk; p._ztAtkUntil = world.time + b.dur;
    buff(p, 'speed', b.speed, b.dur); buff(p, 'aspd', b.aspd, b.dur);
    // vanish: monsters re-pick a target, enemy bots cannot pick him (the same stealth flags as Wei Yan's Shadow Raid)
    p._wyHide = true; p.vanishT = b.dur; p.untargetable = true;
    p._wyReveal = (w) => reveal(w, p);
    for (const e of world.enemies) if (e.target === p) { e.target = null; e.retarget = 0; }
    floatLabel(world, p, 'SHADOW GUARD', L.after); shout(p, 'shadow', 0.9, 1.5, true);
    world.particles.burst('smoke', p.x, p.y - 30, 12, { r: 34 });
    world.fx.ring(p.x, p.y, 10, 130, L.after, 0.3, 6);
    sfx(world, 'dash', p.x, { vol: 0.6, pitch: 0.7 });
    const run = { revealed: false };
    return spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, data: run, update(e, w, dt) {
      if (gone(p)) { reveal(w, p, true); e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      if (p._wyHide) { p.vanishT = Math.max(0.0001, b.dur - e.t); p.untargetable = true; } else run.revealed = true;
      e.after = (e.after || 0) - dt;
      if (p._wyHide && p.moving && !(e.after > 0)) { e.after = 0.1; w.fx.afterimage(`${p.hero.sprite}_1`, p.x, p.y, { h: p.height, flip: p.facing < 0, color: L.after, dur: 0.3, alpha: 0.14 }); }
    }, end(e, w) { reveal(w, p, true); }, top(e, ctx) {
      const k = Math.min(1, e.t * 4) * Math.min(1, (b.dur - e.t) * 3), cy = p.y - p.height * 0.5;
      ctx.save(); ctx.globalCompositeOperation = look === 'b' ? 'source-over' : 'lighter';
      if (p._wyHide) for (let i = 0; i < 7; i++) { const q = (e.t * 0.7 + i / 7) % 1; L.mote(ctx, p.x + Math.sin(i * 2.3 + e.t * 2) * 24, cy + 34 - q * 80, Math.sin(q * Math.PI) * k); }
      else { ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, cy, 46, L.after, 0.16 * k); }   // revealed: the buff keeps a faint edge glow
      ctx.restore();
    } });
  } },
};
