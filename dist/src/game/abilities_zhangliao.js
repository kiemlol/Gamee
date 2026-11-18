// ZHANG LIAO (C016, class spearman, code SP; MyTeam Warlords 2026-10-25). Art = c016_zhangliao #1 (assets/src/c016_zhangliao/install_zly_hero.py).
// User kit: "สกิล ปล่อยมังกรดำ พุ่งไปแนวลึกเหมือนสกิลกวนอู อัลติเป็น ฟันรอบๆตัว สกิล vfx ม่วงดำเรืองแสง สาดพลังสวยๆ".
//   basic            guanyu_basic (Crescent Sweep), his own basic stats
//   zhangliao_skill  Black Dragon Charge   like Guan Yu's Green Dragon Wave: a glowing BLACK dragon (drawDragon of abilities_v7.js in
//                                           violet-black) rushes `range` px along the aim, piercing every foe once (width): dmg + knockback
//   zhangliao_ult    Dragon Whirlwind      he spins his glaive `spins` times round himself, `gap` s apart: every spin hits every foe
//                                           within r (dmg, the last spin harder and knocks back), violet-black slash rings + dragon energy
// Looks (user: "ทำสกิล 3 แบบให้เลือก"): stats.skill.style / stats.ult.style
//   skill  a  Abyss Dragon    one big violet-black dragon with a wide purple glow and smoke on its path
//          b  Twin Shadows    two smaller black dragons twining round each other down the line
//          c  Thunder Dragon  the dragon crackles with lilac lightning, a purple shockwave lane under it
// User picks (2026-10-25): skill look b, ult look c; icons skill = option 3, ult = option 2 (spares in assets/NPCSK).
//   ult    a  Void Ring       wide violet-black slash rings with lilac edges and a purple ground disc
//          b  Dragon Coil     a black dragon coils once round him on every spin
//          c  Storm Crescent  many thin crescent arcs + lilac lightning sparks, a dark smoke burst
import { spawnEffect } from './entity.js';
import { hitLine, targetsFor, dealDamage, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { slashFx, impactFx, sfx, floatLabel } from './abilities_fx.js';
import { drawDragon } from './abilities_v7.js';

const TAU = Math.PI * 2, SQ = 0.5;
const VIOLET = '#9a4aff', LILAC = '#e2c0ff', VOID = '#2a0a4a', BLACK = '#120618';
const DRAGON_F = { main: VIOLET, core: LILAC, alt: '#c070ff', dark: BLACK };
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
const chestY = (p) => p.y - (p.height || 100) * 0.42;
function neon(ctx, c = VIOLET) { ctx.shadowColor = c; ctx.shadowBlur = 22; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** Points of a dragon body: head at (hx, hy) swimming along (ca, sa), lateral wave phase ph, amplitude amp. */
function bodyPts(hx, hy, ca, sa, k, tt, N, SEG, amp, ph, Z) {
  const pts = [];
  for (let i = 0; i < N; i++) {
    const dd = i * SEG;
    if (dd > k + 40) break;
    const env = Math.min(1, i / 4) * (1 - i / N * 0.3);
    const lat = Math.sin(tt * 15 - i * 0.62 + ph) * amp * env, bob = Math.cos(tt * 15 - i * 0.62 + ph) * amp * 0.45 * env;
    pts.push({ x: hx - ca * dd - sa * lat, y: hy - sa * dd * 0.92 + ca * lat * 0.55 - Z - bob });
  }
  return pts;
}

export const ABILITIES_ZHANGLIAO = {
  zhangliao_skill: { cast(world, p, aim) {
    const b = S(p).skill, look = ['a', 'b', 'c'].includes(b.style) ? b.style : 'a', a = aim.angle, ca = Math.cos(a), sa = Math.sin(a);
    p.poseF = 3; p.poseT = Math.max(p.poseT || 0, 0.25);
    floatLabel(world, p, 'BLACK DRAGON', VIOLET); shout(p, 'dragon', 0.7, 1.4);
    slashFx(world, p.x, chestY(p), a, 170, 2.6, VIOLET, LILAC, { dur: 0.3, width: 0.45, edge: LILAC, solid: 'rgba(30,6,50,0.5)' });
    world.shake(5, 0.16); world.fx.flashScreen && world.fx.flashScreen('#3a0a5a', 0.15, 0.2);
    sfx(world, 'slash', p.x, { pitch: 0.6, vol: 0.8 }); sfx(world, 'boss_roar', p.x, { pitch: 1.5, vol: 0.45 }); sfx(world, 'curse', p.x, { pitch: 0.8, vol: 0.4 });
    const x0 = p.x + ca * 40, y0 = p.y + sa * 20, life = b.range / b.speed + 0.25, Z = 54, half = b.width / 2;
    const hits = new Set(), run = { hits: 0, foes: hits };
    const reach = (t) => Math.min(b.range, b.speed * t);
    return spawnEffect(world, { x: x0, y: y0, life, topLayer: true, data: Object.assign(run, { px: x0, py: y0, sp: 0 }), update(e, w, dt) {
      const d = e.data, k = reach(e.t), nx = x0 + ca * k, ny = y0 + sa * k * 0.92;
      if (e.t * b.speed <= b.range + 1) {
        const hs = hitLine(w, p, d.px, d.py, nx, ny, b.width, b.dmg, { exclude: hits, kind: 'phys', knockback: b.knockback, isSkill: true, color: VIOLET });
        for (const t of hs) { run.hits++; impactFx(w, t.x, hy(t), VIOLET, 1.3); w.particles.burst('hit', t.x, hy(t), 8, { colors: [VIOLET, LILAC, '#ffffff'], speed: 1.2 }); }
        if (hs.length) { w.hitstop(0.03); w.camera.kick(ca, sa, 4); }
      }
      d.px = nx; d.py = ny; e.x = nx; e.y = ny;
      d.sp -= dt;
      if (d.sp <= 0) {
        d.sp = 0.016;
        const off = (Math.random() - 0.5) * b.width;
        w.particles.emit(Math.random() < 0.5 ? 'magic' : 'smoke', nx - sa * off * 0.8 - ca * 50, ny - Z + ca * off * 0.4, { n: 1, colors: [VIOLET, LILAC, VOID], size: 1 });
        if (look === 'c' && Math.random() < 0.35) w.particles.burst('spark', nx - ca * 30, ny - Z, 3, { colors: ['#ffffff', LILAC], speed: 1.6 });
      }
    }, render(e, ctx) {
      const tt = e.t, k = reach(tt), fade = tt < life - 0.25 ? 1 : Math.max(0, (life - tt) / 0.25);
      const hx = x0 + ca * k, hy0 = y0 + sa * k * 0.92;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      // the energy lane splashed under the dragon
      const g = ctx.createLinearGradient(x0, y0, hx, hy0); g.addColorStop(0, rgba(VIOLET, 0)); g.addColorStop(1, rgba(VIOLET, 0.35 * fade));
      ctx.strokeStyle = g; ctx.lineWidth = half * (look === 'c' ? 1.4 : 1.0); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0 - 10); ctx.lineTo(hx, hy0 - 10); ctx.stroke();
      if (look === 'c') {   // lilac lightning along the lane
        ctx.strokeStyle = rgba(LILAC, 0.9 * fade); ctx.lineWidth = 2.5; ctx.beginPath();
        for (let i = 0; i <= 14; i++) { const u = i / 14, o = (i % 2 ? 1 : -1) * (10 + 14 * Math.abs(Math.sin(tt * 40 + i))); const px = x0 + (hx - x0) * u, py = y0 - Z + (hy0 - y0) * u; i ? ctx.lineTo(px - sa * o, py + ca * o) : ctx.moveTo(px, py); }
        ctx.stroke();
      }
      glow(ctx, hx, hy0 - Z, half * 1.5, VIOLET, 0.6 * fade);
      glow(ctx, hx, hy0 - Z, half * 0.6, LILAC, 0.5 * fade);
      ctx.restore();
      if (look === 'b') {
        drawDragon(ctx, bodyPts(hx, hy0, ca, sa, k, tt, 20, 15, 30, 0, Z + 10), 0.85, tt, DRAGON_F, fade);
        drawDragon(ctx, bodyPts(hx - ca * 30, hy0 - sa * 30, ca, sa, k - 30, tt, 20, 15, 30, Math.PI, Z - 10), 0.85, tt, { main: '#6a2aff', core: LILAC, alt: VIOLET, dark: BLACK }, fade);
      } else drawDragon(ctx, bodyPts(hx, hy0, ca, sa, k, tt, 24, 17, 26, 0, Z), look === 'a' ? 1.35 : 1.2, tt, DRAGON_F, fade);
    }, lights(e, L) { L.add(e.data.px, e.data.py - 40, 320, { color: VIOLET, intensity: 0.8, glow: 0.45 }); },
    end(e, w) {
      w.particles.burst('magic', e.data.px, e.data.py - Z, 16, { colors: [VIOLET, LILAC, VOID], r: 34 });
      w.fx.ring(e.data.px, e.data.py, 10, 110, VIOLET, 0.3, 6);
    } });
  } },

  zhangliao_ult: { cast(world, p) {
    const b = S(p).ult, look = ['a', 'b', 'c'].includes(b.style) ? b.style : 'a';
    const run = { spins: 0, hits: 0 };
    p.casting = Math.max(p.casting || 0, b.gap * b.spins + 0.1); p.poseF = 3; p.poseT = b.gap * b.spins;
    floatLabel(world, p, 'DRAGON WHIRLWIND', VIOLET); shout(p, 'whirl', 1, 2, true);
    sfx(world, 'boss_roar', p.x, { pitch: 1.2, vol: 0.5 });
    for (let i = 0; i < b.spins; i++) {
      spawnEffect(world, { x: p.x, y: p.y, life: i * b.gap + 0.01, end(e, w) {
        if (gone(p)) return;
        const last = i === b.spins - 1; run.spins++;
        p.facing = i % 2 ? -1 : 1; p.poseF = 3; p.poseT = b.gap;
        for (const f of targetsFor(w, p.team || 'player')) {
          if (!liveA(f) || Math.hypot(f.x - p.x, (f.y - p.y) / SQ) > b.r + (f.r || 0)) continue;
          const d = dealDamage(w, f, b.dmg * (last ? b.lastMul : 1), { source: p, kind: 'phys', isUlt: true, heavy: last, from: p, knockback: last ? b.knockback : 10, color: VIOLET, aoe: true });
          run.hits++; impactFx(w, f.x, hy(f), VIOLET, last ? 1.3 : 0.9);
        }
        // the slash ring of this spin
        const R = b.r, cy = chestY(p);
        spawnEffect(w, { x: p.x, y: p.y, life: 0.4, topLayer: true, render(e2, ctx) {
          const k = e2.t / 0.4, sw = Math.min(1, k / 0.45), fade = k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5, q0 = (i % 2 ? -1 : 1) * sw * TAU;
          ctx.save(); ctx.translate(p.x, cy + 20); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
          if (look === 'c') {
            for (let j = 0; j < 5; j++) { const r = R * (0.55 + j * 0.11); ctx.strokeStyle = rgba(j % 2 ? LILAC : VIOLET, 0.85 * fade); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r, q0 + j, q0 + j + 2.2); ctx.stroke(); }
          } else {
            const g = ctx.createRadialGradient(0, 0, R * 0.4, 0, 0, R * 1.05); g.addColorStop(0, rgba(VOID, 0)); g.addColorStop(0.75, rgba(VIOLET, 0.45 * fade)); g.addColorStop(1, rgba(VIOLET, 0));
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 1.05, 0, TAU); ctx.fill();
            ctx.strokeStyle = rgba(VIOLET, 0.95 * fade); ctx.lineWidth = 18; ctx.beginPath(); ctx.arc(0, 0, R * 0.9, q0 - 2.8, q0); ctx.stroke();
            ctx.strokeStyle = rgba(LILAC, fade); ctx.lineWidth = 5; ctx.stroke();
          }
          ctx.restore();
          if (look === 'b') {   // a black dragon coiling once round him
            const pts = [];
            for (let n = 0; n < 22; n++) { const q = q0 - n * 0.22; pts.push({ x: p.x + Math.cos(q) * R * 0.85, y: cy + 20 + Math.sin(q) * R * 0.85 * SQ - 24 }); }
            drawDragon(ctx, pts, 0.9, e2.t, DRAGON_F, fade);
          }
        } });
        if (look === 'a') w.fx.ring(p.x, p.y, 20, R * 1.15, VIOLET, 0.35, 8);
        if (look === 'c') { w.particles.burst('smoke', p.x, p.y - 30, 6, { r: R * 0.6 }); w.particles.burst('spark', p.x, p.y - 40, 10, { colors: ['#ffffff', LILAC, VIOLET], speed: 2 }); }
        w.particles.burst('magic', p.x, p.y - 40, 10, { r: R * 0.5, colors: [VIOLET, LILAC, VOID] });
        w.fx.light(p.x, p.y - 40, R * 2.4, VIOLET, 0.4, 0.5);
        if (last) { w.shake(7, 0.25); w.hitstop(0.05); }
        sfx(w, 'slash', p.x, { pitch: 0.7 + i * 0.05, vol: 0.7 });
      } });
    }
    return run;
  } },
};
