// SUN CE (C025, class archer, code AC; MyTeam Warlords 2026-10-26). Art = c025_sunce #5 (assets/src/c025_sunce/install_sc_hero.py).
// User kit: "สกิล บัฟเพิ่มพลังโจมตี 25% ความเร็วในการโจมตี 15% ตอนใช้สกิลให้มีหน้าเสือเรืองแสงพุ่งขึ้นมาจากตัว อัลติ จะช๊าดพลังก่อนยิง 3 วิ
//            ยิงแล้วแรงมากเป็นแนวลึกไกล ใครโดนจะกระเด็น ให้เป็น เสือพุ่งออกไปวาดเสือเลย ทำเสือเรืองแสงสวยๆ".
//   basic        archer_basic (Arrow Shot), his own basic stats
//   sunce_skill  Tiger's Spirit     a glowing TIGER HEAD (painted sprite skills/sunce_head_N) roars up out of his body; for `dur` s:
//                                   +`atk` (25%) PHYSICAL damage (combat.js _scAtk) and +`aspd` (15%) attack speed (buffs.aspd)
//   sunce_ult    Tiger Comet Shot   he CHARGES his bow for `charge` (3) s (cannot move, energy gathers at the arrow), then fires: a glowing
//                                   SPIRIT TIGER (sprite skills/sunce_shot_N) rockets `range` px along the aim, width `width`, piercing
//                                   every foe on the line: very heavy dmg and a huge knockback (`knockback`)
// Sprites cut by assets/src/c025_sunce/tiger/cut_sc.py. Looks (stats.skill.style / stats.ult.style, 5 each = sprite N):
//   a  Golden Flame   b  Crimson   c  Azure   d  Jade   e  Violet Storm
import { spawnEffect } from './entity.js';
import { hitLine } from './combat.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { impactFx, sfx, floatLabel, handPos } from './abilities_fx.js';
import { assets } from '../core/assets.js';

const TAU = Math.PI * 2, WHITE = '#ffffff';
const LOOK = {
  a: { n: 1, c: '#ffb02a', c2: '#ffe68a' },
  b: { n: 2, c: '#ff3a2a', c2: '#ffb05a' },
  c: { n: 3, c: '#3ab0ff', c2: '#c8f0ff' },
  d: { n: 4, c: '#2ad88a', c2: '#e0ffb0' },
  e: { n: 5, c: '#a05aff', c2: '#ffffff' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** Draw sprite skills/<id> at height h (fallback: a glow ball when not cut yet). */
function spr(ctx, id, x, y, h, o = {}) {
  const img = assets.img(`skills/${id}`);
  if (!img || !img.width) { glow(ctx, x, y, h * 0.5, o.c || '#ffb02a', o.alpha == null ? 0.8 : o.alpha); return; }
  drawSprite(ctx, `skills/${id}`, x, y, Object.assign({ raw: true, scale: h / img.height, ax: 0.5, ay: 0.5 }, o));
}

export const ABILITIES_SUNCE = {
  sunce_skill: { cast(world, p) {
    const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
    p._scAtk = b.atk; p._scAtkUntil = world.time + b.dur;
    const B = p.buffs && p.buffs.aspd; if (B) { B.v = Math.max(B.t > 0 ? B.v : 0, b.aspd); B.t = Math.max(B.t, b.dur); }
    floatLabel(world, p, `TIGER'S SPIRIT  ATK +${Math.round(b.atk * 100)}%`, L.c); shout(p, 'spirit', 0.8, 1.5);
    p.poseF = 3; p.poseT = 0.4;
    world.fx.ring(p.x, p.y, 10, 140, L.c, 0.4, 7); world.fx.light(p.x, p.y - 60, 320, L.c, 0.6, 0.8);
    world.particles.burst('spark', p.x, p.y - 60, 22, { colors: [WHITE, L.c, L.c2], speed: 1.6 });
    sfx(world, 'boss_roar', p.x, { pitch: 1.5, vol: 0.55 }); sfx(world, 'blessing', p.x, { pitch: 1.1, vol: 0.4 });
    // the tiger head bursts up out of him (1.4 s), then a faint tiger aura stays for the buff
    spawnEffect(world, { x: p.x, y: p.y, life: 1.4, topLayer: true, update(e) { e.x = p.x; e.y = p.y; }, top(e, ctx) {
      const u = e.t / 1.4, rise = Math.min(1, u * 2.2), a = u < 0.7 ? 1 : (1 - u) / 0.3;
      const x = p.x, y = p.y - p.height * 0.5 - rise * 90, h = 70 + rise * 120;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, h * 0.8, L.c, 0.55 * a); ctx.restore();
      spr(ctx, `sunce_head_${L.n}`, x, y, h, { alpha: a, c: L.c });
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; spr(ctx, `sunce_head_${L.n}`, x, y, h, { alpha: 0.3 * a, c: L.c }); ctx.restore();
    } });
    return spawnEffect(world, { x: p.x, y: p.y, life: b.dur, update(e) { if (gone(p) || !(p._scAtkUntil > world.time)) e.t = e.life; e.x = p.x; e.y = p.y; },
      ground(e, ctx, w) {
        const k = Math.min(1, e.t * 3, (p._scAtkUntil - w.time) * 3), T = (w && w.time) || e.t;
        ctx.save(); ctx.translate(p.x, p.y + 2); ctx.scale(1, 0.5); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
        glow(ctx, 0, 0, 60, L.c, 0.3 * k);
        for (let i = 0; i < 6; i++) { const q = T * 2 + i * TAU / 6; ctx.strokeStyle = rgba(i % 2 ? L.c2 : L.c, 0.8 * k); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, 46, q, q + 0.45); ctx.stroke(); }   // tiger-stripe ring
        ctx.restore();
      } });
  } },

  sunce_ult: { cast(world, p, aim) {
    const b = S(p).ult, L = LOOK[b.style] || LOOK.a, a = aim.angle, ca = Math.cos(a), sa = Math.sin(a);
    p.facing = ca >= 0 ? 1 : -1;
    p.casting = Math.max(p.casting || 0, b.charge + 0.15); p.poseF = 3; p.poseT = b.charge + 0.1;
    floatLabel(world, p, 'TIGER COMET SHOT', L.c); shout(p, 'comet', 1, 2, true);
    const run = { fired: false, hits: 0, hit: new Set(), cancelled: false };
    sfx(world, 'portal', p.x, { pitch: 0.6, vol: 0.5 });
    // 1) the charge: energy spirals into the arrow tip, the glow grows, a small tiger head flickers in it
    spawnEffect(world, { x: p.x, y: p.y, life: b.charge, topLayer: true, update(e, w) {
      if (gone(p)) { run.cancelled = true; e.t = e.life; return; }
      p.casting = Math.max(p.casting || 0, b.charge - e.t + 0.15); p.poseF = 3; p.poseT = Math.max(p.poseT || 0, 0.2);
      if (Math.random() < 0.5) { const m = handPos(p, a), q = Math.random() * TAU, r = 90 - (e.t / b.charge) * 50; w.particles.emit('magic', m.x + Math.cos(q) * r, m.y - m.z + Math.sin(q) * r, { n: 1, colors: [L.c, L.c2, WHITE], size: 1 }); }
    }, top(e, ctx) {
      if (gone(p)) return;
      const k = e.t / b.charge, m = handPos(p, a), x = m.x + ca * 20, y = m.y - m.z + sa * 20;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
      glow(ctx, x, y, 20 + 70 * k, L.c, 0.4 + 0.5 * k); glow(ctx, x, y, 8 + 20 * k, WHITE, 0.9);
      for (let i = 0; i < 3; i++) { const q = e.t * 6 + i * TAU / 3, r = 60 * (1 - k) + 18; ctx.strokeStyle = rgba(L.c2, 0.8); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, q, q + 1.4); ctx.stroke(); }
      ctx.restore();
      if (k > 0.4) spr(ctx, `sunce_head_${L.n}`, x, y, 30 + 50 * k, { alpha: (k - 0.4) / 0.6 * (0.6 + 0.4 * Math.sin(e.t * 20)), c: L.c });
    }, end(e, w) {
      if (run.cancelled || gone(p)) return;
      // 2) the shot: the spirit tiger rockets along the aim, piercing everything on the line
      run.fired = true;
      const m = handPos(p, a), x0 = m.x + ca * 30, y0 = p.y + sa * 20, life = b.range / b.speed + 0.25;
      w.fx.flashScreen && w.fx.flashScreen(L.c2, 0.18, 0.2); w.shake(9, 0.3);
      sfx(w, 'boss_roar', p.x, { pitch: 1.1, vol: 0.8 }); sfx(w, 'explosion', p.x, { pitch: 1.4, vol: 0.4 });
      p.recoilT = 0.25;
      const tr = [];
      spawnEffect(w, { x: x0, y: y0, life, topLayer: true, data: { px: x0, py: y0 }, update(e2, w2) {
        const D = e2.data, k = Math.min(b.range, b.speed * e2.t), nx = x0 + ca * k, ny = y0 + sa * k * 0.92;
        if (e2.t * b.speed <= b.range + 1) {
          const hs = hitLine(w2, p, D.px, D.py, nx, ny, b.width, b.dmg, { exclude: run.hit, kind: 'phys', knockback: b.knockback, isUlt: true, color: L.c });
          for (const t of hs) { run.hits++; const ty = t.y - (t.height || 80) * 0.5; impactFx(w2, t.x, ty, L.c, 1.6); w2.particles.burst('spark', t.x, ty, 14, { colors: [WHITE, L.c, L.c2], speed: 2 }); }
          if (hs.length) { w2.hitstop(0.04); w2.camera.kick(ca, sa, 6); }
        }
        D.px = nx; D.py = ny; e2.x = nx; e2.y = ny;
        tr.push([nx, ny]); if (tr.length > 14) tr.shift();
        if (Math.random() < 0.8) w2.particles.emit('ember', nx - ca * 80, ny - 60 + (Math.random() - 0.5) * 50, { n: 1, size: 1.2 });
      }, render(e2, ctx) {
        const fade = e2.t < life - 0.25 ? 1 : Math.max(0, (life - e2.t) / 0.25), d = ca >= 0 ? 1 : -1, Z = 60;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        // the comet trail
        if (tr.length > 1) { neon(ctx, L.c); ctx.strokeStyle = rgba(L.c, 0.5 * fade); ctx.lineWidth = 46; ctx.beginPath(); tr.forEach(([x, y], i) => (i ? ctx.lineTo(x, y - Z) : ctx.moveTo(x, y - Z))); ctx.stroke(); ctx.strokeStyle = rgba(L.c2, 0.8 * fade); ctx.lineWidth = 14; ctx.stroke(); }
        ctx.fillStyle = rgba(L.c, 0.15 * fade); ctx.beginPath(); ctx.ellipse(e2.x - ca * 60, e2.y, b.width * 0.6, b.width * 0.22, 0, 0, TAU); ctx.fill();
        glow(ctx, e2.x, e2.y - Z, 160, L.c, 0.55 * fade);
        ctx.restore();
        const rot = (d < 0 ? a - Math.PI : a) * 0.6;   // tilt a little with the aim, never upside down
        spr(ctx, `sunce_shot_${L.n}`, e2.x, e2.y - Z, 140, { ax: 0.8, flip: d < 0, rot: d < 0 ? -rot : rot, alpha: fade, c: L.c });
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; spr(ctx, `sunce_shot_${L.n}`, e2.x, e2.y - Z, 140, { ax: 0.8, flip: d < 0, rot: d < 0 ? -rot : rot, alpha: 0.3 * fade, c: L.c }); ctx.restore();
      }, lights(e2, Lt) { Lt.add(e2.data.px, e2.data.py - 60, 320, { color: L.c, intensity: 0.9, glow: 0.45 }); } });
    } });
    return run;
  } },
};
