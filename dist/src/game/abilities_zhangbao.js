// ZHANG BAO (C090, class swordman, code SW; MyTeam Warlords 2026-10-24). Art = design c090_zhangbao2 #6 (install_zb_hero.py).
// User kit: "สกิล เพิ่มพลังโจมตีกายภาพ 25% lucky+100 นาน 5 วิ อัลติ หมุนเป็นพายุดาบ ฟาดฟันศัตรูรอบๆตัวที่เดินไป สกิลพายุดาบเรืองแสงๆ".
//   basic           swordman_basic (Great Sword Slash), his own basic stats
//   zhangbao_skill  Earth General's Fury  for `dur` s he deals +atk PHYSICAL damage (combat.js _zbAtkUntil / _zbAtk) and gets
//                                    +luk LUCKY (dodge chance; combat.js _luckUntil / _luckLuk, the thief's Lucky Streak fields)
//   zhangbao_ult    Sword Storm      he spins into a glowing STORM OF BLADES for `dur` s (p.whirl: he can walk, no other attacks):
//                                    every `tick` s every foe within r of him takes dmg (physical, isUlt) - the storm moves with him
// Looks (stats.skill.style / stats.ult.style, 3 each to pick from):
//   skill  a  Earth Fury     an amber-gold aura with rising rock shards and a glowing earth sigil under him
//          b  Blood Rage     a crimson flame aura, red eyes glow, embers
//          c  Lucky Clover   a jade-green aura with gold coins and four-leaf sparkles (the LUCKY part)
//   ult    a  Golden Cyclone   gold blade rings + yellow wind streaks
//          b  Crimson Tempest  blood-red blade rings + ember sparks
//          c  Jade Gale        jade-white blade rings + leaf sparkles
import { spawnEffect } from './entity.js';
import { hitCircle } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important); }

const FURY = {
  a: { main: '#ffb020', core: '#fff3c0', alt: '#ffd860', dark: '#6a3a08' },
  b: { main: '#ff3a2a', core: '#ffd0b0', alt: '#ff8a3a', dark: '#5a0a06' },
  c: { main: '#3ad88a', core: '#f0fff0', alt: '#ffd84a', dark: '#0a4a2a' },
};
const STORM = {
  a: { main: '#ffc030', core: '#ffffff', alt: '#fff0a0', wind: '#ffe070' },
  b: { main: '#ff3a2a', core: '#ffe0c0', alt: '#ff9a3a', wind: '#ff6a4a' },
  c: { main: '#5ae8b0', core: '#ffffff', alt: '#c8ffe8', wind: '#a0ffd0' },
};

export const ABILITIES_ZHANGBAO = {
  zhangbao_skill: { cast(world, p) {
    const b = S(p).skill, style = b.style || 'a', F = FURY[style] || FURY.a, h = p.height || 100;
    p._zbAtk = b.atk; p._zbAtkUntil = world.time + b.dur;
    p._luckLuk = b.luk; p._luckUntil = world.time + b.dur;
    p.poseF = 2; p.poseT = 0.4;
    floatLabel(world, p, 'EARTH GENERAL’S FURY', F.alt); shout(p, 'fury', 0.9, 1.5, true);
    world.fx.ring(p.x, p.y, 20, 200, F.main, 0.5, 10); world.fx.flashScreen(F.main, 0.12, 0.15);
    world.particles.burst('spark', p.x, p.y - h * 0.6, 22, { colors: [F.core, F.main, F.alt], speed: 1.4 });
    sfx(world, 'buff', p.x, { vol: 0.7, pitch: 0.8 }); sfx(world, 'hit_heavy', p.x, { vol: 0.4, pitch: 0.6 });
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, data: { t: 0 }, update(e, w, dt) {
      if (gone(p) || !(p._zbAtkUntil > w.time)) { e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      if (Math.random() < dt * 14) w.particles.emit(style === 'b' ? 'ember' : 'spark', p.x + (Math.random() - 0.5) * h * 0.7, p.y - Math.random() * h, { n: 1, colors: [F.core, F.main, F.alt] });
    }, ground(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 3), t = e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ);
      glow(ctx, 0, 0, 110, F.main, 0.75 * k);
      ctx.strokeStyle = rgba(F.alt, 0.9 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 50, 0, TAU); ctx.stroke();
      for (let i = 0; i < 6; i++) {   // the sigil: earth runes (a) / flame tongues (b) / clover leaves (c)
        const q = i * TAU / 6 + t * (style === 'b' ? 2 : 0.8), x = Math.cos(q) * 64, y = Math.sin(q) * 64;
        if (style === 'c') { ctx.fillStyle = rgba(F.main, 0.85 * k); for (let j = 0; j < 4; j++) { ctx.beginPath(); ctx.arc(x + Math.cos(j * TAU / 4) * 5, y + Math.sin(j * TAU / 4) * 5, 5, 0, TAU); ctx.fill(); } }
        else { ctx.fillStyle = rgba(F.core, 0.85 * k); ctx.fillRect(x - 4, y - 4, 8, 8); }
      }
      ctx.restore();
    }, top(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 3), t = e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, p.y - h * 0.5, h * 1.1, F.main, (0.6 + 0.15 * Math.sin(t * 9)) * k);
      glow(ctx, p.x, p.y - h * 0.5, h * 0.5, F.core, (0.25 + 0.1 * Math.sin(t * 13)) * k);
      for (let i = 0; i < 3; i++) {   // aura flames licking up the body
        const q = (t * 2 + i / 3) % 1, x = p.x + Math.sin(t * 5 + i * 2.1) * h * 0.22;
        glow(ctx, x, p.y - h * (0.2 + q * 0.9), h * 0.32 * (1 - q * 0.6), i % 2 ? F.alt : F.main, 0.5 * Math.sin(q * Math.PI) * k);
      }
      for (let i = 0; i < 14; i++) {   // rising shards / embers / coins
        const q = (t * 1.1 + i / 14) % 1, x = p.x + Math.sin(i * 2.3 + t * 2) * h * 0.45, y = p.y - q * h * 1.3;
        if (style === 'c') { ctx.fillStyle = rgba(F.alt, Math.sin(q * Math.PI) * k); ctx.beginPath(); ctx.ellipse(x, y, 6, 6 * Math.abs(Math.cos(t * 6 + i)) + 1, 0, 0, TAU); ctx.fill(); }
        else glow(ctx, x, y, 11 * (1 - q) + 4, q < 0.5 ? F.alt : F.main, Math.sin(q * Math.PI) * k);
      }
      const ex = p.x + p.facing * h * 0.08, ey = p.y - h * 0.68;   // glowing eyes
      glow(ctx, ex, ey, 20, style === 'c' ? F.alt : F.main, 0.7 * k);
      ctx.restore();
    }, lights(e, L) { L.add(p.x, p.y - 50, 240, { color: F.main, intensity: 0.5, glow: 0.35, flicker: 0.2 }); } });
  } },

  zhangbao_ult: { cast(world, p) {
    const b = S(p).ult, F = STORM[b.style] || STORM.a, h = p.height || 100;
    p.whirl = b.dur;
    floatLabel(world, p, 'SWORD STORM', F.alt); shout(p, 'storm', 1, 1.8, true);
    world.fx.ring(p.x, p.y, 20, b.r * 1.2, F.main, 0.4, 10); world.shake(5, 0.2);
    sfx(world, 'dash', p.x, { pitch: 0.6 }); sfx(world, 'slash', p.x, { pitch: 0.5, vol: 0.9 });
    const run = { ticks: 0, hits: 0 };
    return spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, run, data: { tick: 0.1, ang: 0 }, update(e, w, dt) {
      if (gone(p) || !(p.whirl > 0)) { e.t = e.life; return; }
      const D = e.data; e.x = p.x; e.y = p.y; D.ang += dt * 18;
      D.tick -= dt;
      if (D.tick <= 0) {
        D.tick += b.tick; run.ticks++;
        const hs = hitCircle(w, p, p.x, p.y, b.r, b.dmg, { kind: 'phys', isUlt: true, knockback: b.knockback, silent: run.ticks % 2 === 0 });
        run.hits += hs.length;
        for (const t of hs) w.particles.emit('spark', t.x, t.y - (t.height || 80) * 0.5, { n: 3, colors: [F.core, F.main], speed: 1.3 });
        if (hs.length) w.shake(2 + Math.min(4, hs.length * 0.6), 0.08);
        sfx(w, 'slash', p.x, { vol: 0.45, pitch: 0.7 + (run.ticks % 3) * 0.12 });
      }
      if (Math.random() < dt * 40) { const a = D.ang + Math.random() * 0.6; w.particles.emit('spark', p.x + Math.cos(a) * b.r * 0.9, p.y - h * 0.3 + Math.sin(a) * b.r * 0.4, { n: 1, colors: [F.core, F.main, F.alt], speed: 1.4 }); }
      if (Math.random() < dt * 20) { const a = Math.random() * TAU; w.particles.emit('dust', p.x + Math.cos(a) * b.r * 0.85, p.y + Math.sin(a) * b.r * 0.5, { n: 1 }); }
    }, ground(e, ctx) {
      const k = Math.min(1, e.t * 6) * Math.min(1, (e.life - e.t) * 4);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(p.x, p.y); ctx.scale(1, SQ);
      glow(ctx, 0, 0, b.r * 1.1, F.main, 0.4 * k);
      ctx.strokeStyle = rgba(F.alt, 0.7 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
      ctx.restore();
    }, render(e, ctx) {
      const k = Math.min(1, e.t * 6) * Math.min(1, (e.life - e.t) * 4), A = e.data.ang;
      const cy = p.y - h * 0.32, rx = b.r * 0.95, ry = rx * 0.42;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(F.main, 0.18 * k); ctx.lineWidth = 40; ctx.beginPath(); ctx.ellipse(p.x, cy, rx, ry, 0, 0, TAU); ctx.stroke();
      for (let ring = 0; ring < 3; ring++) {   // three glowing blade rings, wind streaks between them
        const rr = 0.55 + ring * 0.22, yo = -ring * 18;
        ctx.strokeStyle = rgba(F.wind, 0.35 * k); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(p.x, cy + yo, rx * rr, ry * rr, 0, A * (1 + ring * 0.3), A * (1 + ring * 0.3) + 2.2); ctx.stroke();
        for (let i = 0; i < 3; i++) {   // the blades: bright crescents sweeping round
          const a0 = A * (1.2 + ring * 0.25) + i * TAU / 3 + ring;
          ctx.strokeStyle = rgba(F.main, 0.85 * k); ctx.lineWidth = 9 - ring * 2;
          ctx.beginPath(); ctx.ellipse(p.x, cy + yo, rx * rr, ry * rr, 0, a0, a0 + 0.9); ctx.stroke();
          ctx.strokeStyle = rgba(F.core, 0.95 * k); ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(p.x, cy + yo, rx * rr, ry * rr, 0, a0 + 0.5, a0 + 0.9); ctx.stroke();
          glow(ctx, p.x + Math.cos(a0 + 0.9) * rx * rr, cy + yo + Math.sin(a0 + 0.9) * ry * rr, 26, F.core, 0.7 * k);
        }
      }
      glow(ctx, p.x, cy, b.r * 0.8, F.main, 0.3 * k);
      ctx.restore();
    }, lights(e, L) { L.add(p.x, p.y - 40, b.r * 1.6, { color: F.main, intensity: 0.55, glow: 0.4, flicker: 0.25 }); } });
  } },
};
