// GONGSUN KANG (C114, class swordman, code SW; MyTeam Warlords 2026-10-25). Art = c012_xuzhu2 #6 (assets/src/c012_xuzhu2/install_gsk_hero.py).
// User kit: "สกิลบัฟเพิ่มพลังโจมตี 25% Hit+200 อัลติทุบพื้นเป็นวงกว้างติด Stun 50% 3 วิ ระเบิดสีขาวเหลือง พื้นแตก ทำเรืองแสงๆ".
//   basic             swordman_basic (Mace Swing), his own basic stats
//   gongsunkang_skill War Fury       himself for `dur` s: +atk damage (combat.js _gkAtk hook) and +hit Hit points (game/mtw_hit.js statsOf)
//   gongsunkang_ult   Earth Shatter  leaps and smashes the ground: every foe within r takes dmg and has a `stunChance` chance to be
//                                    STUNNED for `stun` s (straight onto status.stun, past ccResist); white-yellow blast, glowing cracks
// Looks (user 2026-10-25: "ออกแบบ iconskill 3 แบบ skill 3 แบบ"): stats.skill.style / stats.ult.style
//   skill  a  Blazing Fury   orange-red flames licking up round him + a golden target sigil over his head
//          b  Golden Eye     a turning gold crosshair ring at his feet and a glowing eye sigil, gold sparks
//          c  War Drum       pulsing red-gold war-drum rings and a glowing chest sigil
//   ult    a  White Nova     a blinding white-yellow dome flash + glowing radial cracks
//          b  Crater Ring    an expanding ring of light, jagged glowing cracks, flying rock chips
//          c  Sunburst       pillars of yellow light bursting out of the crack lines
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, applyStatus, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important); }
function neon(ctx, c) { ctx.globalCompositeOperation = 'source-over'; ctx.shadowColor = c; ctx.shadowBlur = 22; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }

function sigil(ctx, x, y, r, k, t, col) {   // a golden target: two rings, four ticks, a dot
  ctx.strokeStyle = rgba(col, 0.95 * k); ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, r * 0.55, t * 2, t * 2 + 4.5); ctx.stroke();
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + t; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75); ctx.lineTo(x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3); ctx.stroke(); }
  glow(ctx, x, y, r * 0.5, '#ffffff', 0.9 * k);
}

// ---------------------------------------------------------------- War Fury looks (hero p, fade k, time t, height h)
const FURY = {
  a: { ground(ctx, p, k, t) {   // Blazing Fury
    ctx.save(); ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ); glow(ctx, 0, 0, 90, '#ff5a1a', 0.6 * k);
    ctx.strokeStyle = rgba('#ffb030', 0.9 * k); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, 60, 0, TAU); ctx.stroke(); ctx.restore();
  }, top(ctx, p, k, t, h) {
    for (let i = 0; i < 12; i++) {
      const q = (t * 1.4 + i / 12) % 1, side = i % 2 ? 1 : -1, x = p.x + side * (h * 0.32 + Math.sin(i * 1.7 + t * 4) * 7), y = p.y - q * h * 1.15;
      glow(ctx, x, y, 16 * (1 - q) + 6, q < 0.45 ? '#ffd040' : '#ff3a1a', 0.75 * Math.sin(q * Math.PI) * k);
      ctx.fillStyle = rgba(q < 0.45 ? '#ffb020' : '#ff3a1a', 0.9 * Math.sin(q * Math.PI) * k); ctx.beginPath(); ctx.ellipse(x, y, 5 * (1 - q) + 3, 12 * (1 - q) + 5, 0, 0, TAU); ctx.fill();   // flame tongue
    }
    glow(ctx, p.x, p.y - h * 0.5, h * 0.7, '#ff5a1a', 0.22 * k);
    sigil(ctx, p.x, p.y - h * 1.6 + Math.sin(t * 3) * 4, 20, k, t, '#ffd040');
  } },
  b: { ground(ctx, p, k, t) {   // Golden Eye
    ctx.save(); ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ); glow(ctx, 0, 0, 100, '#ffc030', 0.6 * k); ctx.lineWidth = 6; sigil(ctx, 0, 0, 70, k, t, '#ffd040'); ctx.restore();
  }, top(ctx, p, k, t, h) {
    const y = p.y - h * 1.6;
    glow(ctx, p.x, p.y - h * 0.5, h * 0.6, '#ffc030', 0.3 * k); glow(ctx, p.x, y, 56, '#ffc030', 0.85 * k);
    ctx.strokeStyle = rgba('#ffe890', 0.95 * k); ctx.lineWidth = 3.5;
    ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(p.x - 34, y); ctx.quadraticCurveTo(p.x, y - 24, p.x + 34, y); ctx.quadraticCurveTo(p.x, y + 24, p.x - 34, y); ctx.stroke();
    ctx.fillStyle = rgba('#ffb020', 0.95 * k); ctx.beginPath(); ctx.arc(p.x, y, 10, 0, TAU); ctx.fill();
    for (let i = 0; i < 6; i++) { const q = (t * 1.1 + i / 6) % 1, a = i * 1.1; glow(ctx, p.x + Math.cos(a) * 30 * (1 + q), p.y - h * 0.6 - q * h * 0.6, 12, '#fff0a0', Math.sin(q * Math.PI) * k); }
  } },
  c: { ground(ctx, p, k, t) {   // War Drum
    ctx.save(); ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ); glow(ctx, 0, 0, 90, '#e83a1a', 0.5 * k);
    for (let i = 0; i < 3; i++) { const q = (t * 1.2 + i / 3) % 1; ctx.strokeStyle = rgba(i % 2 ? '#ffd040' : '#ff5a2a', 0.95 * (1 - q) * k); ctx.lineWidth = 6 * (1 - q) + 2; ctx.beginPath(); ctx.arc(0, 0, 30 + q * 90, 0, TAU); ctx.stroke(); }
    ctx.restore();
  }, top(ctx, p, k, t, h) {
    const y = p.y - h * 0.55, pulse = 1 + 0.15 * Math.sin(t * 10);
    glow(ctx, p.x, y, 50 * pulse, '#ff7a2a', 0.7 * k);
    ctx.strokeStyle = rgba('#ffe070', 0.95 * k); ctx.lineWidth = 4;
    ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 - Math.PI / 2; ctx[i ? 'lineTo' : 'moveTo'](p.x + Math.cos(a) * 22 * pulse, y + Math.sin(a) * 22 * pulse); } ctx.closePath(); ctx.stroke();
    glow(ctx, p.x, y, 12, '#ffffff', 0.9 * k);
  } },
};

// ---------------------------------------------------------------- Earth Shatter looks (centre x,y, radius r, progress q 0..1, fade k)
function cracks(ctx, x, y, r, u, k, seed, col, w) {   // glowing radial cracks out to u x r
  for (let i = 0; i < 9; i++) {
    let a = i * TAU / 9 + seed, px = x, py = y; ctx.strokeStyle = rgba(col, 0.95 * k); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(px, py);
    for (let s = 1; s <= 6; s++) { a += ((i * 7 + s * 3) % 5 - 2) * 0.12; const d = r * u * s / 6; px = x + Math.cos(a) * d; py = y + Math.sin(a) * d * SQ; ctx.lineTo(px, py); }
    ctx.stroke();
  }
}
const SHATTER = {
  a: { draw(ctx, x, y, r, q, k) {   // White Nova
    const u = Math.min(1, q * 3);
    cracks(ctx, x, y, r, u, k, 0.3, '#ffe060', 7); cracks(ctx, x, y, r, u, k, 0.3, '#ffffff', 2.5);
    const d = Math.min(1, q * 4), a = Math.max(0, 1 - q * 1.6);
    glow(ctx, x, y - 40, r * 1.1 * d, '#ffffff', 0.9 * a); glow(ctx, x, y - 30, r * 0.8 * d, '#ffe060', 0.8 * a);
    ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); ctx.strokeStyle = rgba('#fff4b0', 0.95 * a); ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(0, 0, r * d, 0, TAU); ctx.stroke(); ctx.restore();
  } },
  b: { draw(ctx, x, y, r, q, k) {   // Crater Ring
    const u = Math.min(1, q * 2.5);
    cracks(ctx, x, y, r * 0.9, u, k, 1.1, '#ffc020', 9); cracks(ctx, x, y, r * 0.9, u, k, 1.1, '#fff8d0', 3);
    for (let i = 0; i < 2; i++) { const v = Math.min(1, q * 2 - i * 0.25); if (v <= 0) continue;
      ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); ctx.strokeStyle = rgba(i ? '#ffffff' : '#ffd040', 0.95 * (1 - v * 0.7) * k); ctx.lineWidth = 14 - i * 6; ctx.beginPath(); ctx.arc(0, 0, r * v, 0, TAU); ctx.stroke(); ctx.restore(); }
    glow(ctx, x, y - 20, r * 0.6, '#ffe060', 0.7 * Math.max(0, 1 - q * 2));
    ctx.fillStyle = rgba('#8a7050', k); for (let i = 0; i < 10; i++) { const a = i * 0.63, d = r * 0.4 * q * (1 + i % 3 * 0.3), hgt = Math.sin(Math.min(1, q * 1.5) * Math.PI) * (60 + i * 6); ctx.fillRect(x + Math.cos(a) * d - 5, y + Math.sin(a) * d * SQ - hgt - 5, 10, 8); }
  } },
  c: { draw(ctx, x, y, r, q, k) {   // Sunburst
    const u = Math.min(1, q * 3);
    cracks(ctx, x, y, r, u, k, 2.0, '#ffd020', 6); cracks(ctx, x, y, r, u, k, 2.0, '#ffffff', 2);
    for (let i = 0; i < 9; i++) {   // light pillars at the crack tips
      const a = i * TAU / 9 + 2.0, px = x + Math.cos(a) * r * 0.85 * u, py = y + Math.sin(a) * r * 0.85 * u * SQ, v = Math.max(0, Math.sin(Math.min(1, q * 1.4) * Math.PI)) * k, H = 170;
      const g = ctx.createLinearGradient(px, py, px, py - H); g.addColorStop(0, rgba('#ffffff', 0.95 * v)); g.addColorStop(0.4, rgba('#ffe060', 0.7 * v)); g.addColorStop(1, rgba('#ffe060', 0));
      ctx.fillStyle = g; ctx.fillRect(px - 9, py - H, 18, H); glow(ctx, px, py, 34, '#ffe060', 0.7 * v);
    }
    glow(ctx, x, y - 30, r * 0.7, '#ffffff', 0.85 * Math.max(0, 1 - q * 2));
  } },
};

export const ABILITIES_GONGSUNKANG = {
  gongsunkang_skill: { cast(world, p) {
    const b = S(p).skill, look = FURY[b.style] || FURY.a, until = world.time + b.dur;
    p._gkAtk = b.atk; p._gkAtkUntil = until; p._gkHit = b.hit; p._gkHitUntil = until;
    p.poseF = 2; p.poseT = 0.4;
    floatLabel(world, p, 'WAR FURY', '#ffb030'); shout(p, 'fury', 0.8, 1.4, true);
    world.fx.ring(p.x, p.y, 20, 200, '#ff8a2a', 0.5, 12);
    world.particles.burst('spark', p.x, p.y - 60, 24, { colors: ['#fff0a0', '#ffb030', '#ff5a1a'], speed: 1.5 });
    sfx(world, 'buff', p.x, { vol: 0.7, pitch: 0.8 });
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, update(e, w) { e.x = p.x; e.y = p.y; if (gone(p) || !(p._gkAtkUntil > w.time)) e.t = e.life; },
      ground(e, ctx) { const k = Math.min(1, e.t * 5) * Math.min(1, (b.dur - e.t) * 3); ctx.save(); neon(ctx, '#ff8a2a'); look.ground(ctx, p, k, e.t); ctx.restore(); },
      top(e, ctx) { const k = Math.min(1, e.t * 5) * Math.min(1, (b.dur - e.t) * 3); ctx.save(); neon(ctx, '#ffb030'); look.top(ctx, p, k, e.t, p.height || 100); ctx.restore(); },
      lights(e, L) { L.add(p.x, p.y - 50, 220, { color: '#ff8a2a', intensity: 0.4, glow: 0.25 }); } });
  } },

  gongsunkang_ult: { cast(world, p) {
    const b = S(p).ult, look = SHATTER[b.style] || SHATTER.a, run = { hits: 0, stunned: 0 };
    floatLabel(world, p, 'EARTH SHATTER', '#ffe060'); shout(p, 'shatter', 0.9, 1.5, true);
    p.casting = Math.max(p.casting || 0, b.leap + 0.25); p.poseF = 2; p.poseT = b.leap;
    spawnEffect(world, { x: p.x, y: p.y, life: b.leap, end(e, w) {   // the smash lands after the leap
      if (gone(p)) return;
      p.poseF = 3; p.poseT = 0.35;
      const x = p.x, y = p.y;
      for (const f of targetsFor(w, p.team || 'player')) {
        if (!liveA(f) || Math.hypot(f.x - x, (f.y - y) / SQ) > b.r + (f.r || 0)) continue;
        const d = dealDamage(w, f, b.dmg, { source: p, kind: 'phys', isUlt: true, heavy: true, from: { x, y }, knockback: b.knockback, color: '#ffe060', aoe: true }); run.hits++;
        // a landed hit only, through applyStatus (Vanish / CC immunity; audit 2026-10-25); full b.stun past ccResist as before
        if (d > 0 && live(f) && f.status && Math.random() < b.stunChance) { applyStatus(f, { stun: b.stun / (1 - Math.min(0.9, f.ccResist || 0)), source: p }); if (f.status.stun > 0) run.stunned++; }
      }
      impactFx(w, x, y - 20, '#ffe060', 2.4); w.shake(10, 0.4); sfx(w, 'explosion', x, { vol: 0.8, pitch: 0.8 });
      if (w.fx.flashScreen) w.fx.flashScreen('#fff4c0', 0.25, 0.3);
      w.particles.burst('spark', x, y - 30, 40, { colors: ['#ffffff', '#fff0a0', '#ffd040'], speed: 2.2 });
      spawnEffect(w, { x, y, life: b.life, ground(e2, ctx) {
        const q = e2.t / b.life, k = Math.min(1, (b.life - e2.t) * 2.5);
        ctx.save(); neon(ctx, '#ffd040'); look.draw(ctx, x, y, b.r, q, k); ctx.restore();
      }, lights(e2, L) { L.add(x, y - 30, b.r * 1.6, { color: '#ffe060', intensity: 0.7 * Math.max(0, 1 - e2.t / b.life), glow: 0.4 }); } });
    } });
    return run;
  } },
};
