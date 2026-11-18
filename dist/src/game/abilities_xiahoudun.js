// XIAHOU DUN (C018, class swordman, code SW; MyTeam Warlords 2026-10-25). Art = c018_xiahoudun #6 (assets/src/c018_xiahoudun/install_xhd_hero.py).
// User kit: "สกิลดาบสายฟ้าสีดำ ฟันลงที่1 เป้าหมายอย่างรุนแรง มีสายฟ้าดำฟาดลงมาที่พื้นเรืองแสงสวยงาม อัลติบัฟหมู่เพิ่มพลังโจมตีกายภาพ 100% 8 วินาที".
//   basic             swordman_basic (Black Blade Slash), his own basic stats
//   xiahoudun_skill   Black Thunder Cleave  he leaps at the foe nearest the aim point (<= reach) and cleaves it ONCE: dmg (x the hero page
//                                           Damage like a basic hit, heavy) while a black lightning bolt crashes down on it and the ground
//                                           cracks and glows (r: a small splash for the look only - one target takes the damage)
//   xiahoudun_ult     One-Eyed Fury         a war cry: he and every ally within r get +atk (100%) PHYSICAL attack damage for `dur` (8) s
//                                           (combat.js _xdAtk / _xdAtkUntil, physical hits only) and a red war aura
// Looks (user: "ทำสกิลให้เลือก 5 แบบ"): stats.skill.style / stats.ult.style
//   skill  a  Void Bolt       a thick black bolt with violet edges, a violet crack star on the ground
//          b  Storm Crack     the ground splits in glowing violet cracks all round the foe
//          c  Twin Thunder    two black bolts crossing down onto the foe, white sparks
//          d  Shadow Pillar   a column of black-violet light swallows the foe
//          e  Dark Dragon     a zigzag bolt ending in a glowing dragon-eye flash and a ring of black flames
//   ult    a  Crimson Aura    red-gold flame aura round every buffed ally
//          b  War Banner      a glowing Wei banner over him, gold rings on the allies
//          c  Black Lightning black-violet sparks crackle round every buffed ally
//          d  Fire Pillars    short red pillars of fire rise under the allies
//          e  Red Eye         his eye flashes red, a red shockwave rolls out over the team
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel } from './abilities_fx.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5;
const BLACK = '#120818', VIOLET = '#9a4aff', LILAC = '#e2c0ff', WHITE = '#ffffff', RED = '#ff3a2a', GOLD = '#ffd25a', EMBER = '#ff8a2a';
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function neon(ctx, c = VIOLET) { ctx.shadowColor = c; ctx.shadowBlur = 22; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** A jagged bolt from (x, top) down to (x2, y). */
function bolt(ctx, x, top, x2, y, wd, col, edge, seed) {
  const pts = []; const n = 10;
  for (let i = 0; i <= n; i++) { const u = i / n; pts.push([x + (x2 - x) * u + (i && i < n ? Math.sin(seed + i * 2.7) * 18 : 0), top + (y - top) * u]); }
  for (const [w2, c] of [[wd * 2.4, edge], [wd, col], [wd * 0.35, WHITE]]) {
    ctx.strokeStyle = c; ctx.lineWidth = w2; ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke();
  }
}

// ---------------------------------------------------------------- the strike looks (x, y = the foe's feet, k = 0..1 time, al = fade)
const STRIKE = {
  a(ctx, x, y, k, al, T) {   // Void Bolt
    ctx.save(); neon(ctx); ctx.globalAlpha = al; bolt(ctx, x + 30, y - 700, x, y - 20, 12, BLACK, rgba(VIOLET, 0.8), T * 30); ctx.restore();
    ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
    glow(ctx, 0, 0, 160, VIOLET, 0.6 * al);
    ctx.strokeStyle = rgba(LILAC, 0.9 * al); ctx.lineWidth = 4; for (let i = 0; i < 8; i++) { const q = i * TAU / 8; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(q) * 140 * (0.6 + 0.4 * k), Math.sin(q) * 140 * (0.6 + 0.4 * k)); ctx.stroke(); }
    ctx.restore();
  },
  b(ctx, x, y, k, al, T) {   // Storm Crack
    ctx.save(); neon(ctx); ctx.globalAlpha = al; bolt(ctx, x - 20, y - 650, x, y - 20, 9, BLACK, rgba(VIOLET, 0.7), T * 25); ctx.restore();
    ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
    glow(ctx, 0, 0, 200, VIOLET, 0.45 * al);
    for (let i = 0; i < 12; i++) { let px = 0, py = 0, q = i * TAU / 12; ctx.strokeStyle = rgba(i % 2 ? VIOLET : LILAC, 0.95 * al); ctx.lineWidth = 5 - (i % 3); ctx.beginPath(); ctx.moveTo(0, 0);
      for (let s = 0; s < 5; s++) { q += Math.sin(i * 3 + s) * 0.4; px += Math.cos(q) * 40 * k; py += Math.sin(q) * 40 * k; ctx.lineTo(px, py); } ctx.stroke(); }
    ctx.restore();
  },
  c(ctx, x, y, k, al, T) {   // Twin Thunder
    ctx.save(); neon(ctx); ctx.globalAlpha = al;
    bolt(ctx, x - 160, y - 680, x, y - 30, 9, BLACK, rgba(VIOLET, 0.8), T * 31); bolt(ctx, x + 160, y - 680, x, y - 30, 9, BLACK, rgba(VIOLET, 0.8), T * 17);
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y - 40, 120, LILAC, 0.7 * al); glow(ctx, x, y - 40, 40, WHITE, al); ctx.restore();
  },
  d(ctx, x, y, k, al, T) {   // Shadow Pillar
    ctx.save(); ctx.globalCompositeOperation = 'source-over'; const wd = 70 + 40 * k;
    const g = ctx.createLinearGradient(x - wd, 0, x + wd, 0); g.addColorStop(0, rgba(BLACK, 0)); g.addColorStop(0.5, rgba(BLACK, 0.85 * al)); g.addColorStop(1, rgba(BLACK, 0));
    ctx.fillStyle = g; ctx.fillRect(x - wd, y - 720, wd * 2, 720);
    ctx.globalCompositeOperation = 'lighter'; neon(ctx); ctx.strokeStyle = rgba(VIOLET, 0.9 * al); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x - wd * 0.6, y - 720); ctx.lineTo(x - wd * 0.6, y); ctx.moveTo(x + wd * 0.6, y - 720); ctx.lineTo(x + wd * 0.6, y); ctx.stroke();
    ctx.translate(x, y); ctx.scale(1, SQ); glow(ctx, 0, 0, 170, VIOLET, 0.5 * al); ctx.restore();
  },
  e(ctx, x, y, k, al, T) {   // Dark Dragon
    ctx.save(); neon(ctx); ctx.globalAlpha = al; bolt(ctx, x + 60, y - 700, x, y - 60, 14, BLACK, rgba(VIOLET, 0.85), T * 40); ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y - 60, 70, RED, 0.7 * al); glow(ctx, x, y - 60, 22, '#ffe0e0', al);   // the dragon eye
    ctx.translate(x, y); ctx.scale(1, SQ); neon(ctx);
    for (let i = 0; i < 14; i++) { const q = i * TAU / 14 + T * 2, r = 120 + 20 * k; glow(ctx, Math.cos(q) * r, Math.sin(q) * r, 26, VIOLET, 0.55 * al); }
    ctx.restore();
  },
};
// ---------------------------------------------------------------- One-Eyed Fury looks on every buffed ally (a = 0..1)
const FURY = {
  a(ctx, u, a, T) { const h = u.height || 100; ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 5; i++) { const v = (T * 1.4 + i * 0.21) % 1, q = T * 3 + i * TAU / 5; glow(ctx, u.x + Math.cos(q) * 30, u.y - v * h * 1.1, 16 * (1 - v) + 6, v < 0.5 ? GOLD : RED, 0.75 * a * (1 - v)); } glow(ctx, u.x, u.y - h * 0.5, h * 0.8, RED, 0.25 * a); ctx.restore(); },
  b(ctx, u, a, T) { ctx.save(); ctx.translate(u.x, u.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, GOLD); ctx.strokeStyle = rgba(GOLD, 0.8 * a); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 60 + Math.sin(T * 4) * 6, 0, TAU); ctx.stroke(); glow(ctx, 0, 0, 80, RED, 0.3 * a); ctx.restore(); },
  c(ctx, u, a, T) { const h = u.height || 100; ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx); ctx.strokeStyle = rgba(VIOLET, 0.85 * a); ctx.lineWidth = 2.5; for (let i = 0; i < 3; i++) { const q = T * 6 + i * 2.1; const x0 = u.x + Math.cos(q) * 34, y0 = u.y - h * (0.3 + 0.2 * i); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + 10, y0 - 14); ctx.lineTo(x0 - 4, y0 - 22); ctx.lineTo(x0 + 8, y0 - 36); ctx.stroke(); } glow(ctx, u.x, u.y - h * 0.5, h * 0.7, RED, 0.22 * a); ctx.restore(); },
  d(ctx, u, a, T) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { const x0 = u.x - 30 + i * 20, ht = 40 + 20 * Math.abs(Math.sin(T * 5 + i)); const g = ctx.createLinearGradient(0, u.y, 0, u.y - ht); g.addColorStop(0, rgba(EMBER, 0.8 * a)); g.addColorStop(1, rgba(RED, 0)); ctx.fillStyle = g; ctx.fillRect(x0 - 7, u.y - ht, 14, ht); } ctx.restore(); },
  e(ctx, u, a, T) { ctx.save(); ctx.translate(u.x, u.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; const r = 50 + ((T * 60) % 40); ctx.strokeStyle = rgba(RED, 0.8 * a * (1 - (r - 50) / 40)); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); glow(ctx, 0, 0, 70, RED, 0.3 * a); ctx.restore(); },
};

export const ABILITIES_XIAHOUDUN = {
  xiahoudun_skill: { cast(world, p, aim) {
    const b = S(p).skill, look = STRIKE[b.style] ? b.style : 'a';
    let tgt = null, bd = Infinity;
    for (const e of targetsFor(world, p.team || 'player')) { if (!live(e) || Math.hypot(e.x - p.x, e.y - p.y) > b.reach) continue; const d = Math.hypot(e.x - aim.x, e.y - aim.y); if (d < bd) { bd = d; tgt = e; } }
    const run = { tgt, dmg: 0 };
    floatLabel(world, p, 'BLACK THUNDER', VIOLET); shout(p, 'thunder', 0.7, 1.4);
    p.casting = Math.max(p.casting || 0, b.leap + 0.25); p.invuln = Math.max(p.invuln || 0, b.leap);
    if (!tgt) return run;
    const x0 = p.x, y0 = p.y, side = tgt.x >= p.x ? -1 : 1, tx = tgt.x + side * 70, ty = tgt.y;
    p.facing = side < 0 ? 1 : -1; p.poseF = 2; p.poseT = b.leap;
    sfx(world, 'dash', p.x, { vol: 0.6, pitch: 0.8 });
    return spawnEffect(world, { x: tgt.x, y: tgt.y, life: b.leap + 0.7, topLayer: true, data: run, update(e, w) {
      if (!gone(p) && e.t <= b.leap) { const u = e.t / b.leap; p.x = x0 + (tx - x0) * u; p.y = y0 + (ty - y0) * u; p.z = Math.sin(u * Math.PI) * 90; }
      if (!e.data.hit && e.t >= b.leap) {
        e.data.hit = true; p.z = 0; p.poseF = 3; p.poseT = 0.4;
        if (live(tgt)) { e.x = tgt.x; e.y = tgt.y; run.dmg = dealDamage(w, tgt, b.dmg, { source: p, kind: 'phys', isSkill: true, heavy: true, knockback: 40, from: p, color: VIOLET }) || 0; impactFx(w, tgt.x, hy(tgt), VIOLET, 1.8); }
        w.shake(10, 0.35); w.hitstop(0.07); w.fx.flashScreen && w.fx.flashScreen('#2a0a4a', 0.25, 0.25);
        w.fx.light(e.x, e.y - 60, 520, VIOLET, 0.8, 0.7);
        w.particles.burst('spark', e.x, e.y - 40, 30, { colors: [WHITE, LILAC, VIOLET], speed: 2.4 });
        w.particles.burst('smoke', e.x, e.y - 20, 8, { r: 50 });
        sfx(w, 'thunder', e.x, { vol: 0.8, pitch: 0.8 }); sfx(w, 'hit_heavy', e.x, { vol: 0.8, pitch: 0.7 });
      }
    }, render(e, ctx, w) {
      if (!e.data.hit) return;
      const k = Math.min(1, (e.t - b.leap) / 0.15), al = Math.max(0, 1 - Math.max(0, e.t - b.leap - 0.2) / 0.5);
      STRIKE[look](ctx, e.x, e.y, k, al, (w && w.time) || e.t);
    }, lights(e, L) { if (e.data.hit) L.add(e.x, e.y - 60, 360, { color: VIOLET, intensity: 0.8, glow: 0.4 }); } });
  } },

  xiahoudun_ult: { cast(world, p) {
    const b = S(p).ult, look = FURY[b.style] ? b.style : 'a', until = world.time + b.dur;
    const team = world.players.filter((q) => !gone(q) && (q.team || 'player') === (p.team || 'player') && Math.hypot(q.x - p.x, q.y - p.y) <= b.r);
    for (const q of team) { q._xdAtk = b.atk; q._xdAtkUntil = until; floatLabel(world, q, 'ATK +' + Math.round(b.atk * 100) + '%', RED); }
    floatLabel(world, p, 'ONE-EYED FURY', RED); shout(p, 'fury', 1, 2, true);
    world.fx.flashScreen && world.fx.flashScreen('#ff3a1a', 0.3, 0.25);
    world.fx.ring(p.x, p.y, 20, b.r, RED, 0.55, 12); world.fx.ring(p.x, p.y, 10, b.r * 0.6, GOLD, 0.4, 6);
    world.particles.burst('ember', p.x, p.y - 50, 28, { r: 50, speed: 2 }); world.shake(8, 0.3);
    sfx(world, 'boss_roar', p.x, { pitch: 1.0, vol: 0.7 }); sfx(world, 'blessing', p.x, { pitch: 0.8, vol: 0.4 });
    return spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, data: { team }, update(e) { e.x = p.x; e.y = p.y; },
      top(e, ctx, w) {
        const a = Math.min(1, e.t * 4, (b.dur - e.t) * 2), T = (w && w.time) || e.t;
        for (const q of e.data.team) if (!gone(q) && q._xdAtkUntil > w.time) FURY[look](ctx, q, a, T);
      } });
  } },
};
