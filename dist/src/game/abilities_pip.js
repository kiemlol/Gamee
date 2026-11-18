// PIP (pip, class mage; MyTeam Warlords 2026-10-29). Art = the NPCTOWN Owl Scholar (men_st_06), who is also the camp stylist. User kit:
// "Pip ให้เป็น อาชีพ นักเวท มีสกิล ปล่อยหินก้อนใหญ่ ลงมาทับศัตรูวงกว้าง stun 3 วิ อัลติ ปล่อยแผ่นดินแตก เปลี่ยนสภาพอากาศ ให้พื้นร้าวแตก มีละอองไฟ
// ทำให้ศัตรูติด หวาดกลัวและมีโอกาส stun 20% ให้ทำสวยๆเรืองแสง ทำสกิล 3 แบบ".
//   pip_basic  Owl Bolt           magefire_basic
//   pip_skill  Boulder Drop       a huge glowing boulder falls on the aim (<= range) after `fall` s: `dmg` MAGIC to every foe within r + STUN `stun` s
//   pip_ult    Earthquake Inferno for `dur` s the weather turns (dark red sky tint, ember rain) and the ground CRACKS (glowing lava cracks, radius r
//                                 around where he stood): every `tick` s every foe inside takes `dmg` MAGIC, is FEARED ('fear') and has a
//                                 `stunCh` chance to be stunned `stun` s
// Looks (stats.skill.style / stats.ult.style, 3 each): a Amber (gold earth, orange lava)  b Crimson (red rock, crimson lava)  c Jade (green rock, jade fire)
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { addEffect } from './effects.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
// PAINTED VFX (user 2026-10-30: "Pip Seera ไปทำมาใหม่โคตรไม่สวย ไม่มีให้สั่งวาดใหม่"): fx/npc/pip_boulder|impact|crack|ember_<a|b|c>
// (assets/src/npc_vfx/*.txt); the drawn shapes below are only a fallback when the art is missing
const FX = (n, st) => { const id = `fx/npc/pip_${n}_${st || 'a'}`; return assets.has(id) ? id : null; };
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { ABILITIES } from './abilities.js';
import { auraOn, motes as glowMotes, lightBurst, shards, crackStar } from './enemy_nb_glow.js';   // user 2026-11-08: see-through and glowing
import { emberStorm } from './weather.js';   // the falling-ember sky (the same weather VFX as Pang Tong's Ember Storm)

const TAU = Math.PI * 2;
export const PIP_LOOK = {
  a: { name: 'Amber', rock: '#8a6a4a', rune: '#ffd86a', lava: '#ff8a2a', lava2: '#ffe08a', sky: '#3a1408' },
  b: { name: 'Crimson', rock: '#6a3a3a', rune: '#ff6a6a', lava: '#ff3a2a', lava2: '#ffb0a0', sky: '#3a0810' },
  c: { name: 'Jade', rock: '#3a5a4a', rune: '#6affb0', lava: '#2adf8a', lava2: '#c8ffe0', sky: '#0a2a1a' },
};
const S = (p) => p.skStats || p.hero.stats;
const PAL = (L) => [L.lava, L.rune, L.lava2];
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
const foesIn = (world, p, x, y, r) => targetsFor(world, p.team || 'player').filter((o) => liveA(o) && Math.hypot(o.x - x, (o.y - y) * 2) <= r);

function aimPoint(world, p, aim, range) {
  let x = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * range * 0.6, y = aim && aim.y != null ? aim.y : p.y;
  const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1;
  if (d > range) { x = p.x + dx * range / d; y = p.y + dy * range / d; }
  if (world.clampPoint) { const c = world.clampPoint(x, y); if (c) { x = c.x; y = c.y; } }
  return { x, y };
}

export const ABILITIES_PIP = {
  pip_basic: { cast(world, p, aim) { return ABILITIES.magefire_basic.cast(world, p, aim); } },

  pip_skill: { cast(world, p, aim) {
    const b = S(p).skill, L = PIP_LOOK[b.style] || PIP_LOOK.a, at = aimPoint(world, p, aim, b.range);
    p.poseF = 3; p.poseT = 0.5; p.facing = at.x >= p.x ? 1 : -1;
    floatLabel(world, p, 'BOULDER DROP', L.rune); shout(p, 'boulder', 0.8, 1.4);
    sfx(world, 'magic', p.x, { pitch: 0.7, vol: 0.5 });
    spawnEffect(world, { x: at.x, y: at.y, life: b.fall, topLayer: true,
      ground(e, ctx) {   // the shadow grows where it will land
        const k = e.t / b.fall; ctx.save(); ctx.translate(at.x, at.y); ctx.scale(1, 0.5);
        ctx.fillStyle = rgba(L.lava, 0.16 + 0.24 * k); ctx.beginPath(); ctx.arc(0, 0, b.r * (0.3 + 0.7 * k), 0, TAU); ctx.fill();
        ctx.strokeStyle = rgba(L.rune, 0.6 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke(); ctx.restore();
      },
      top(e, ctx) {   // the glowing boulder falling from the sky
        const k = e.t / b.fall, y = at.y - 60 - (1 - k) * 640, R = b.r * 0.55, art = FX('boulder', b.style);
        if (art) {   // user 2026-11-08: the falling rock is see-through and glows, with a trail of light straight above it
          ctx.save(); glow(ctx, at.x, y, R * 2.6, L.rune, 0.6);
          const G = ctx.createLinearGradient(0, y - R * 5.5, 0, y); G.addColorStop(0, rgba(L.lava, 0)); G.addColorStop(1, rgba(L.rune, 0.7));
          ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = G; ctx.beginPath(); ctx.ellipse(at.x, y - R * 2.7, R * 0.72, R * 2.9, 0, 0, TAU); ctx.fill();
          ctx.globalCompositeOperation = 'source-over'; drawSprite(ctx, art, at.x, y, { h: R * 2.6, ay: 0.5, rot: e.t * 1.5, alpha: 0.55 });
          ctx.globalCompositeOperation = 'lighter'; drawSprite(ctx, art, at.x, y, { h: R * 2.6, ay: 0.5, rot: e.t * 1.5, alpha: 0.55 });
          glow(ctx, at.x, y, R * 1.1, L.lava2, 0.55); ctx.restore(); return; }
        ctx.save(); glow(ctx, at.x, y, R * 1.8, L.rune, 0.5);
        ctx.fillStyle = L.rock; ctx.strokeStyle = '#140a06'; ctx.lineWidth = 4; ctx.beginPath();
        for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + e.t * 2, rr = R * (0.85 + 0.15 * Math.sin(i * 2.7)); ctx[i ? 'lineTo' : 'moveTo'](at.x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = rgba(L.rune, 0.9); ctx.lineWidth = 3;
        for (let i = 0; i < 3; i++) { const a = i * 2.1 + e.t * 2; ctx.beginPath(); ctx.moveTo(at.x + Math.cos(a) * R * 0.2, y + Math.sin(a) * R * 0.2); ctx.lineTo(at.x + Math.cos(a + 0.6) * R * 0.7, y + Math.sin(a + 0.6) * R * 0.7); ctx.stroke(); }
        ctx.restore();
      },
      end(e, w) {
        for (const f of foesIn(w, p, at.x, at.y, b.r)) {
          dealDamage(w, f, b.dmg, { source: p, kind: 'magic', dmgType: 'magic', knockback: 20, color: L.rune, stun: b.stun, aoe: true });
          if (f.status) f.status.stun = Math.max(f.status.stun || 0, b.stun);
        }
        w.fx.ring(at.x, at.y, 20, b.r * 1.2, L.rune, 0.6, 14); w.fx.light(at.x, at.y - 20, b.r * 2.4, L.rune, 0.7, 0.4);
        lightBurst(w, at.x, at.y, b.r * 0.85, PAL(L), { rays: 11 }); shards(w, at.x, at.y, 16, PAL(L), { R: 26 }); crackStar(w, at.x, at.y, b.r * 1.1, 7, PAL(L), 1.4); glowMotes(w, at.x, at.y, b.r, 1.2, [L.rune, L.lava2], { n: 20, H: 240 });
        w.particles.burst('spark', at.x, at.y - 30, 30, { colors: [L.rune, '#ffffff'], speed: 2.4 });
        impactFx(w, at.x, at.y - 30, L.rune, 2.2); w.shake(10, 0.35); sfx(w, 'explosion', at.x, { pitch: 0.5, vol: 0.8 });
        const imp = FX('impact', b.style);   // the painted impact burst, growing and fading on the ground
        if (imp) spawnEffect(w, { x: at.x, y: at.y + 2, life: 0.7, topLayer: true, top(q, c) { const u = q.t / q.life; c.save(); c.globalCompositeOperation = 'lighter'; drawSprite(c, imp, at.x, at.y + 20, { h: b.r * 1.5 * (0.7 + 0.5 * u), alpha: 0.75 * (1 - u * u) }); c.restore(); } });
      } });
  } },

  pip_ult: { cast(world, p) {
    const b = S(p).ult, L = PIP_LOOK[b.style] || PIP_LOOK.a, cx = p.x, cy = p.y;
    p.poseF = 3; p.poseT = 0.6;
    floatLabel(world, p, 'EARTHQUAKE INFERNO', L.lava2); shout(p, 'quake', 1, 1.6, true);
    world.shake(12, 0.6); sfx(world, 'explosion', cx, { pitch: 0.4, vol: 0.9 }); sfx(world, 'thunder', cx, { pitch: 0.6, vol: 0.6 });
    // WEATHER VFX like Zhuge Liang / Pang Tong (user 2026-10-30: "ฝนไฟเอาออกใช้ vfx แทนเป็นละอองไฟ ตกลงมา เป็นสกิลประเภทเดียวกับ ขงเบ้ง บังทอง"):
    // the room's sky turns into falling glowing embers (weather.js emberStorm) for the ult's time; the ground cracks stay as the painted decal
    auraOn(world, { get x() { return p.x; }, get y() { return p.y; }, r: 36, drawH: (p.height || 100) * 1.3, get _killed() { return gone(p); } }, b.dur, PAL(L)); glowMotes(world, cx, cy, b.r, b.dur, [L.lava, L.lava2, L.rune], { n: 46, H: 280 });
    emberStorm(world, b.dur); world.fx.flashScreen && world.fx.flashScreen('#ffb060', 0.25, 0.35);
    const cracks = Array.from({ length: 11 }, (_, i) => { const a = i / 11 * TAU + Math.random() * 0.3, pts = [[0, 0]]; let x = 0, y = 0;
      for (let k = 0; k < 5; k++) { const ang = a + (Math.random() - 0.5) * 0.7; x += Math.cos(ang) * b.r * 0.2; y += Math.sin(ang) * b.r * 0.2; pts.push([x, y]); } return pts; });
        spawnEffect(world, { x: cx, y: cy, life: b.dur, data: { tick: 0.2 }, update(e, w, dt) {
      if (gone(p)) { e.t = e.life; return; }
      e.data.tick -= dt; if (e.data.tick > 0) return; e.data.tick += b.tick;
      for (const f of foesIn(w, p, cx, cy, b.r)) {
        dealDamage(w, f, b.dmg, { source: p, kind: 'magic', dmgType: 'magic', isUlt: true, proc: true, color: L.lava2, aoe: true });
        addEffect(f, 'fear', p);
        if (Math.random() < b.stunCh && f.status) { f.status.stun = Math.max(f.status.stun || 0, b.stun); w.particles.burst('spark', f.x, f.y - 60, 8, { colors: ['#ffe060'], speed: 1 }); }
      }
      for (let i = 0; i < 3; i++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * b.r; lightBurst(w, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.5, 66, PAL(L), { rays: 4, life: 0.45 }); }   // light bursting out of the cracks
      w.shake(2, 0.1);
    },
    ground(e, ctx, w) {   // glowing lava cracks across the ground
      const k = Math.min(1, e.t * 3, (e.life - e.t) * 1.5), T = (w && w.time) || e.t, pulse = 0.75 + 0.25 * Math.sin(T * 6);
      const crack = FX('crack', b.style);
      if (crack) { ctx.save(); glow(ctx, cx, cy, b.r * 1.2, L.lava, 0.35 * k * pulse); drawSprite(ctx, crack, cx, cy + b.r * 0.36, { h: b.r * 0.78, alpha: k * 0.6 }); ctx.globalCompositeOperation = 'lighter'; drawSprite(ctx, crack, cx, cy + b.r * 0.36, { h: b.r * 0.78, alpha: k * 0.6 * pulse }); ctx.restore(); return; }
      ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.5);
      ctx.fillStyle = rgba(L.sky, 0.35 * k); ctx.beginPath(); ctx.arc(0, 0, b.r * 1.05, 0, TAU); ctx.fill();   // scorched ground
      glow(ctx, 0, 0, b.r * 1.1, L.lava, 0.35 * k * pulse);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const c of cracks) {
        for (const [wd, col, al] of [[22, '#140604', 0.85], [13, L.lava, 0.95], [5, L.lava2, 1]]) {
          ctx.strokeStyle = rgba(col, al * k * pulse); ctx.lineWidth = wd; ctx.beginPath();
          c.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.stroke();
        }
      }
      ctx.restore();
    } });
  } },
};
