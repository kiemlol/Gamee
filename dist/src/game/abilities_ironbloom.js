// IRON BLOOM (ironbloom, class bomber; MyTeam Warlords 2026-10-29). Art = the NPCTOWN Iron Bloom (bomber_b2_10), who is also the camp
// explore scout (she replaced Margaret). User kit: "สกิล ปาระเบิดไฟ เมื่อปาลงพื้นแล้วจะเกิดควันอีก 5 วิ ทำให้ศัตรูติดตาบอด / อัลติ โยนระเบิดยักษ์
// ใส่ศัตรู โดนทั้งไฟไหม้และติด stun 2 วิ / ให้ทำสกิล 3 แบบ".
//   ironbloom_basic  Bomb Toss        bomber_basic
//   ironbloom_skill  Fire Smoke Bomb  a fire bomb lobbed at the aim (<= range): blast `dmg` within r + BURN, then a SMOKE cloud stays `smokeDur` s
//                                     (radius smokeR): every foe inside is BLIND (effects.js 'blind', refreshed while inside)
//   ironbloom_ult    Giant Bomb       a HUGE bomb lobbed at the aim: blast `dmg` within r, every foe hit BURNS and is STUNNED `stun` s
// Looks (stats.skill.style / stats.ult.style, 3 each): a Ember (orange fire, grey smoke)  b Violet (purple fire, violet smoke)  c Jade (green fire, toxic smoke)
import { spawnEffect } from './entity.js';
import { dealDamage } from './combat.js';
import { addEffect } from './effects.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { ABILITIES_BOMBER_JOB, foesNear, foesNearA, lob, freeThrowPoint, foeAt, drawBomb } from './abilities_bomber_job.js';
import { blindTo } from './abilities_gongsunxi.js';

const TAU = Math.PI * 2;
export const IB_LOOK = {
  a: { name: 'Ember', fire: '#ff8a2a', fire2: '#ffe08a', smoke: '#6a6470', smoke2: '#a8a0b0' },
  b: { name: 'Violet', fire: '#c05aff', fire2: '#f0c8ff', smoke: '#4a3a64', smoke2: '#9a80c8' },
  c: { name: 'Jade', fire: '#3adf7a', fire2: '#c8ffd8', smoke: '#3a5a48', smoke2: '#8ac8a0' },
};
const S = (p) => p.skStats || p.hero.stats;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

/** Where a thrown bomb lands: the free-throw aim point (player), else the nearest foe in range (bots), else straight ahead. */
function landAt(world, p, aim, range) {
  const f = freeThrowPoint(p, aim, range);
  if (f) return f;
  const t = foesNear(world, p, p.x, p.y, range).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  if (t) return { x: t.x, y: t.y };
  const a = (aim && aim.angle) || (p.facing < 0 ? Math.PI : 0);
  return { x: p.x + Math.cos(a) * range * 0.7, y: p.y + Math.sin(a) * range * 0.5 };
}

function blast(world, p, x, y, r, dmg, L, o = {}) {
  const main = foeAt(world, p, x, y, r);
  for (const f of foesNearA(world, p, x, y, r)) {
    dealDamage(world, f, f === main ? dmg : dmg * 0.8, { source: p, kind: 'phys', isUlt: !!o.ult, knockback: o.ult ? 60 : 24, color: L.fire2, stun: o.stun || 0, aoe: true });
    addEffect(f, 'burn', p);
    if (o.stun && f.status) f.status.stun = Math.max(f.status.stun || 0, o.stun);
  }
  world.fx.ring(x, y, 10, r, L.fire, 0.4, o.ult ? 14 : 8);
  world.fx.light(x, y - 20, r * 2.2, L.fire, 0.6, 0.4);
  world.particles.burst('spark', x, y - 16, o.ult ? 46 : 20, { colors: [L.fire2, L.fire, '#ffffff'], speed: o.ult ? 3 : 1.6 });
  world.particles.burst('smoke', x, y - 10, o.ult ? 12 : 6, { r: r * 0.3 });
  impactFx(world, x, y - 18, L.fire, 1 + r / 120);
  sfx(world, 'explosion', x, { vol: o.ult ? 0.7 : 0.4, pitch: o.ult ? 0.6 : 1.1 });
  world.shake(o.ult ? 9 : 3, o.ult ? 0.3 : 0.12);
}

/** The lingering smoke cloud: foes inside are BLIND (refreshed every 0.4 s). */
function smokeCloud(world, p, x, y, b, L) {
  return spawnEffect(world, { x, y, life: b.smokeDur, data: { tick: 0, puffs: Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * TAU, d: 0.35 + Math.random() * 0.5, s: 0.5 + Math.random() * 0.5 })) },
    update(e, w, dt) {
      e.data.tick -= dt;
      if (e.data.tick > 0) return;
      e.data.tick = 0.4;
      for (const f of foesNear(w, p, x, y, b.smokeR)) blindTo(f, p, b.blindLv || 1);
    },
    ground(e, ctx, w) {
      const T = (w && w.time) || e.t, k = Math.min(1, e.t * 3, (e.life - e.t) * 1.5); if (k <= 0) return;
      ctx.save();
      glow(ctx, x, y, b.smokeR * 1.15, L.fire, 0.12 * k);
      for (const q of e.data.puffs) {
        const px = x + Math.cos(q.a + T * 0.3) * b.smokeR * q.d, py = y + Math.sin(q.a + T * 0.3) * b.smokeR * q.d * 0.5 - 20;
        ctx.fillStyle = rgba(L.smoke, 0.5 * k); ctx.beginPath(); ctx.arc(px, py, b.smokeR * 0.42 * q.s, 0, TAU); ctx.fill();
        ctx.fillStyle = rgba(L.smoke2, 0.35 * k); ctx.beginPath(); ctx.arc(px - 8, py - 10, b.smokeR * 0.26 * q.s, 0, TAU); ctx.fill();
      }
      ctx.restore();
    } });
}

/** A giant bomb look for the ult (big black ball with the gold flower mark). */
function drawGiant(ctx, x, y, r, t) {
  drawBomb(ctx, x, y, r, t);
  ctx.save(); ctx.fillStyle = '#ffd24a';
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU - Math.PI / 2; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.22, y + Math.sin(a) * r * 0.22, r * 0.14, 0, TAU); ctx.fill(); }
  ctx.restore();
}

export const ABILITIES_IRONBLOOM = {
  ironbloom_basic: { cast(world, p, aim) { return ABILITIES_BOMBER_JOB.bomber_basic.cast(world, p, aim); } },

  ironbloom_skill: { cast(world, p, aim) {
    const b = S(p).skill, L = IB_LOOK[b.style] || IB_LOOK.a, at = landAt(world, p, aim, b.range);
    p.poseF = 3; p.poseT = 0.35; p.facing = at.x >= p.x ? 1 : -1;
    floatLabel(world, p, 'FIRE SMOKE BOMB', L.fire2); shout(p, 'smoke', 0.8, 1.4);
    sfx(world, 'whoosh', p.x, { pitch: 1.2, vol: 0.4 });
    lob(world, p, at.x, at.y, 0.55, (w) => { blast(w, p, at.x, at.y, b.r, b.dmg, L); smokeCloud(w, p, at.x, at.y, b, L); }, 11);
  } },

  ironbloom_ult: { cast(world, p, aim) {
    const b = S(p).ult, L = IB_LOOK[b.style] || IB_LOOK.a, at = landAt(world, p, aim, b.range);
    p.poseF = 3; p.poseT = 0.5; p.facing = at.x >= p.x ? 1 : -1;
    floatLabel(world, p, 'GIANT BOMB!', L.fire2); shout(p, 'giant', 1, 1.6, true);
    sfx(world, 'whoosh', p.x, { pitch: 0.6, vol: 0.6 });
    lob(world, p, at.x, at.y, 0.9, (w) => blast(w, p, at.x, at.y, b.r, b.dmg, L, { ult: true, stun: b.stun }), 26, drawGiant);
  } },
};
