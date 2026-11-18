// SEERA (seera, class mage; MyTeam Warlords 2026-10-29). Art = the NPCTOWN Star Seer (women6_mf_04), who is also the story chief Seera
// (was Chief Alder). User kit: "Seera ให้เป็นนักเวท มีสกิล ปล่อยพลังดวงดาวลงพื้นพุ่งหน้ากระดานกว่าหน่อย ใบ้ศัตรู 3 วิ อัลติ ปล่อยดวงดาวเรืองแสงหลากสี สวยๆ
// โจมตีศัตรู ให้ทำสกิล 3 แบบ".
//   seera_basic  Star Bolt        magefire_basic
//   seera_skill  Starfall Wave    a band of star power rushes forward along the ground (length `len`, width `width`) at `speed`: every foe it
//                                 passes takes `dmg` MAGIC and is SILENCED `silence` s (monsters: _silenceUntil, enemy.js - no special moves;
//                                 enemy heroes: no skill / ult for the time, _silenceUntil read by player.js)
//   seera_ult    Rainbow Starfall for `dur` s glowing multi-coloured stars rain on foes near her (radius r): every `every` s one star falls on a
//                                 foe (random), `dmg` MAGIC within `splash`
// Looks (stats.skill.style / stats.ult.style, 3 each): a Starlight (gold-white)  b Aurora (cyan-violet)  c Rose (pink-gold)
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
// PAINTED VFX (user 2026-10-30: "Pip Seera ไปทำมาใหม่โคตรไม่สวย ไม่มีให้สั่งวาดใหม่"): fx/npc/seera_wave|star|fall|burst_<a|b|c>
// (assets/src/npc_vfx/*.txt); the drawn shapes are only a fallback when the art is missing
const FX = (n, st) => { const id = `fx/npc/seera_${n}_${st || 'a'}`; return assets.has(id) ? id : null; };
import { motes as glowMotes, lightBurst } from './enemy_nb_glow.js';   // user 2026-11-08: stars fall straight down, see-through and glowing, each its own hit
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { ABILITIES } from './abilities.js';

const TAU = Math.PI * 2;
export const SEERA_LOOK = {
  a: { name: 'Starlight', main: '#ffe08a', core: '#ffffff', alt: '#7ab8ff' },
  b: { name: 'Aurora', main: '#6af0ff', core: '#f0ffff', alt: '#b07aff' },
  c: { name: 'Rose', main: '#ff9ad8', core: '#fff0f8', alt: '#ffd86a' },
};
const RAINBOW = ['#ff5a5a', '#ffa83a', '#ffe04a', '#6aef7a', '#5ac8ff', '#a87aff', '#ff7ad8'];
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function star(ctx, x, y, r, col, a = 1, outline = true) {
  ctx.save(); ctx.globalAlpha *= a; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = col; ctx.beginPath();
  for (let i = 0; i < 10; i++) { const q = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(q) * rr, y + Math.sin(q) * rr); }
  ctx.closePath(); ctx.fill(); if (outline) { ctx.lineWidth = Math.max(2, r * 0.18); ctx.strokeStyle = 'rgba(20,10,40,0.85)'; ctx.stroke(); }
  ctx.restore();
}

/** A star falling straight down: a trail of light above it, see-through body, bright core. */
function fallStar(ctx, x, y, R, col) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const G = ctx.createLinearGradient(0, y - 260, 0, y); G.addColorStop(0, rgba(col, 0)); G.addColorStop(1, rgba(col, 0.75)); ctx.fillStyle = G; ctx.beginPath(); ctx.ellipse(x, y - 130, R * 0.6, 135, 0, 0, TAU); ctx.fill();
  glow(ctx, x, y, R * 2.6, col, 0.75);
  ctx.restore();
  star(ctx, x, y, R, col, 0.62, false);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; star(ctx, x, y, R * 0.72, col, 0.7, false); star(ctx, x, y, R * 0.36, '#ffffff', 1, false); ctx.restore();
}

export const ABILITIES_SEERA = {
  seera_basic: { cast(world, p, aim) { return ABILITIES.magefire_basic.cast(world, p, aim); } },

  seera_skill: { cast(world, p, aim) {
    const b = S(p).skill, L = SEERA_LOOK[b.style] || SEERA_LOOK.a;
    const a = aim && Number.isFinite(aim.angle) ? aim.angle : (p.facing < 0 ? Math.PI : 0), dx = Math.cos(a), dy = Math.sin(a) * 0.5;
    p.poseF = 3; p.poseT = 0.45; p.facing = dx >= 0 ? 1 : -1;
    floatLabel(world, p, 'STARFALL WAVE', L.core); shout(p, 'wave', 0.8, 1.4);
    sfx(world, 'magic', p.x, { pitch: 1.3, vol: 0.5 }); sfx(world, 'whoosh', p.x, { pitch: 1.4, vol: 0.4 });
    // user 2026-11-08: "ให้สกิลตกลงมาแนวดิ่ง ทำดาเมจแยก ใสและเรืองแสง": a line of stars drops straight down, one after another along the aim; each star is its own hit (b.dmg x 0.55: a foe stands under about two of them)
    const x0 = p.x, y0 = p.y, step = b.width * 1.15, n = Math.max(3, Math.ceil(b.len / step)), gap = step / b.speed, fall = 0.3, splash = b.width * 1.1, each = Math.max(1, Math.round(b.dmg * 0.55)), silenced = new Set(), stars = [];
    const LS = [L.alt, L.main, L.core];
    spawnEffect(world, { x: x0, y: y0, life: n * gap + fall + 0.15, topLayer: true, data: { k: 0 }, update(e, w) {
      while (e.data.k < n && e.t >= e.data.k * gap) { const i = e.data.k++, d = (i + 0.5) * step; stars.push({ x: x0 + dx * d, y: y0 + dy * d, t: e.t, done: false, col: i % 2 ? L.alt : L.main }); }
      for (const s of stars) {
        if (s.done || e.t - s.t < fall) continue;
        s.done = true;
        for (const f of targetsFor(w, p.team || 'player')) {
          if (!liveA(f) || Math.hypot(f.x - s.x, (f.y - s.y) * 1.6) > splash) continue;
          dealDamage(w, f, each, { source: p, kind: 'magic', dmgType: 'magic', knockback: 10, color: s.col, aoe: true });
          if (!silenced.has(f)) { silenced.add(f); f._silenceUntil = Math.max(f._silenceUntil || 0, w.time + b.silence); floatLabel(w, f, 'SILENCED', L.alt); }
        }
        lightBurst(w, s.x, s.y, splash * 0.72, LS, { rays: 5, life: 0.42 }); glowMotes(w, s.x, s.y, splash * 0.8, 0.7, [L.main, L.alt, L.core], { n: 6, H: 150 });
        sfx(w, 'magic', s.x, { pitch: 1.5 + Math.random() * 0.4, vol: 0.28 });
      }
    },
    ground(e, ctx) {   // where each star will land
      ctx.save();
      for (const s of stars) { if (s.done) continue; const k = Math.min(1, (e.t - s.t) / fall); ctx.save(); ctx.translate(s.x, s.y); ctx.scale(1, 0.42); ctx.fillStyle = rgba(s.col, 0.14 + 0.26 * k); ctx.beginPath(); ctx.arc(0, 0, splash * (0.4 + 0.6 * k), 0, TAU); ctx.fill(); ctx.restore(); }
      ctx.restore();
    },
    top(e, ctx) { for (const s of stars) { if (s.done) continue; const u = Math.min(1, (e.t - s.t) / fall); fallStar(ctx, s.x, s.y - 12 - 640 * (1 - u * u), 30, s.col); } } });
  } },

  seera_ult: { cast(world, p) {
    const b = S(p).ult, L = SEERA_LOOK[b.style] || SEERA_LOOK.a;
    p.poseF = 3; p.poseT = 0.6;
    floatLabel(world, p, 'RAINBOW STARFALL', L.core); shout(p, 'starfall', 1, 1.6, true);
    world.fx.ring(p.x, p.y, 20, b.r, L.main, 0.6, 12); sfx(world, 'blessing', p.x, { pitch: 1.4, vol: 0.6 });
    const falls = [];
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.8, topLayer: true, data: { cd: 0.1, n: 0 }, update(e, w, dt) {
      if (gone(p)) { e.t = Math.max(e.t, b.dur); }
      for (const s of falls) s.t += dt;
      for (const s of falls) if (!s.done && s.t >= s.fall) {
        s.done = true;
        for (const f of targetsFor(w, p.team || 'player')) if (liveA(f) && Math.hypot(f.x - s.x, (f.y - s.y) * 2) <= b.splash) dealDamage(w, f, b.dmg, { source: p, kind: 'magic', dmgType: 'magic', isUlt: true, proc: true, color: s.col, aoe: true });
        w.fx.ring(s.x, s.y, 8, b.splash, s.col, 0.35, 8); w.particles.burst('spark', s.x, s.y - 20, 18, { colors: [s.col, '#ffffff'], speed: 1.8 });
        impactFx(w, s.x, s.y - 20, s.col, 1.1); lightBurst(w, s.x, s.y, b.splash * 0.75, [s.col, s.col, '#ffffff'], { rays: 5, life: 0.42 }); sfx(w, 'magic', s.x, { pitch: 1.6 + Math.random() * 0.4, vol: 0.3 });
      }
      if (e.t >= b.dur || gone(p)) return;
      e.data.cd -= dt; if (e.data.cd > 0) return; e.data.cd += b.every;
      const foes = targetsFor(w, p.team || 'player').filter((f) => live(f) && Math.hypot(f.x - p.x, (f.y - p.y) * 1.4) <= b.r);
      const t = foes.length ? foes[(Math.random() * foes.length) | 0] : null;
      const x = t ? t.x : p.x + (Math.random() - 0.5) * b.r * 1.4, y = t ? t.y : p.y + (Math.random() - 0.5) * b.r * 0.6;
      falls.push({ x, y, t: 0, fall: 0.45, col: RAINBOW[e.data.n++ % RAINBOW.length], sx: x, done: false });
    },
    top(e, ctx, w) {
      const k = Math.min(1, e.t * 3, (b.dur + 0.8 - e.t) * 2), burst = FX('burst', b.style);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, p.y - 60, 110, L.main, 0.25 * k);
      for (const s of falls) {
        if (s.done) { const a = Math.max(0, 1 - (s.t - s.fall) / 0.5); if (a > 0 && burst) drawSprite(ctx, burst, s.x, s.y + 16, { h: b.splash * 1.6 * (1.25 - a * 0.25), alpha: a * 0.7 }); continue; }
        const u = s.t / s.fall; fallStar(ctx, s.x, s.y - 10 - 560 * (1 - u * u), 28, s.col);
      }
      ctx.restore();
    } });
  } },
};
