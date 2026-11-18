// WEI YAN (C010, class thief, code AS; MyTeam Warlords 2026-10-24). Art = c010_weiyan #1 (assets/src/shu8).
// User kit: "สกิล บัฟเพิ่มความเร็ว, ความเร็วในการตี, พลังโจมตีกายภาพ 10% มีโอกาสตีติด stun 10% อัลติหายตัวได้ให้ทำตัวใส เพิ่มพลังโจมตี
// กายภาพ 10% Critical+20 เวลา 10 วินาที จะไม่โดนโจมตีกายภาพ หรือเวทล๊อคเป้า ศัตรูจะมองไม่เห็นตัว แต่จะโดนเวทหมู่ที่ลงพื้น ถ้าโดนจะเผยตัว
// ทันที แต่บัฟยังอยู่".
//   basic          thief_basic (Twin Fang), his own basic stats
//   weiyan_skill   Raider's Fury  for `dur` s: +speed move speed, +aspd attack speed (buffs.speed / buffs.aspd), +atk
//                                 PHYSICAL damage (combat.js _wySkUntil / _wySkAtk) and every hit has stunCh chance to stun
//                                 for `stun` s (combat.js _wyStunCh / _wyStun)
//   weiyan_ult     Shadow Raid    for `dur` s: +atk PHYSICAL damage and +crit Critical (combat.js _wyUltUntil / _wyUltAtk /
//                                 _wyCrit) and he VANISHES (drawn see-through): vanishT + untargetable = monsters and enemy
//                                 bots lose him, weapon hits / projectiles / targeted spells pass. Ground AoE magic still
//                                 lands and REVEALS him at once (combat.js calls p._wyReveal) - the ATK / Crit buff stays.
import { spawnEffect } from './entity.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';

const TAU = Math.PI * 2;
const S = (p) => p.skStats || p.hero.stats;

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
function buff(p, key, v, t) {
  const B = p.buffs && p.buffs[key];
  if (!B) return;
  B.v = Math.max(B.t > 0 ? B.v : 0, v); B.t = Math.max(B.t, t);
}
/** Is Wei Yan hidden by Shadow Raid right now? */
export const hidden = (p) => !!(p && p._wyHide && p.vanishT > 0);
/** End the stealth only (the ATK / Crit buff keeps running). */
function reveal(world, p, quiet) {
  if (!p._wyHide) return;
  p._wyHide = false; p.vanishT = 0; p.untargetable = false;
  if (!quiet) {
    p._wyRevealed = (p._wyRevealed || 0) + 1;
    floatLabel(world, p, 'REVEALED!', '#ff8a6a');
    world.particles.burst('smoke', p.x, p.y - 40, 8, { r: 30 });
    world.fx.ring(p.x, p.y, 10, 80, '#ff8a6a', 0.25, 5);
  }
}

export const ABILITIES_WEIYAN = {
  weiyan_skill: { cast(world, p) {
    const b = S(p).skill;
    p._wySkUntil = world.time + b.dur; p._wySkAtk = b.atk; p._wyStunCh = b.stunCh; p._wyStun = b.stun;
    buff(p, 'speed', b.speed, b.dur); buff(p, 'aspd', b.aspd, b.dur);
    floatLabel(world, p, "RAIDER'S FURY", '#ff6a4a');
    world.fx.ring(p.x, p.y, 10, 120, '#ff6a4a', 0.35, 6);
    world.particles.burst('spark', p.x, p.y - 40, 16, { colors: ['#ff6a4a', '#ffd27a', '#ffffff'], speed: 1.3 });
    sfx(world, 'dash', p.x, { vol: 0.5, pitch: 0.9 });
    shout(p, 'fury', 0.7, 1.4);
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, update(e) { if (p.dead || p.out || !(p._wySkUntil > world.time)) e.t = e.life; e.x = p.x; e.y = p.y; },
      ground(e, ctx) {
        // a red war-paint ring with three slashing marks circling his feet
        const k = Math.min(1, e.t * 5) * Math.min(1, (p._wySkUntil - world.time) * 3);
        ctx.save(); ctx.translate(p.x, p.y + 2); ctx.scale(1, 0.5); ctx.globalCompositeOperation = 'lighter';
        glow(ctx, 0, 0, 54, '#ff6a4a', 0.25 * k);
        ctx.strokeStyle = rgba('#ff6a4a', 0.6 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 40, 0, TAU); ctx.stroke();
        for (let i = 0; i < 3; i++) { const q = e.t * 3 + i * TAU / 3; ctx.strokeStyle = rgba('#ffd27a', 0.85 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 40, q, q + 0.5); ctx.stroke(); }
        ctx.restore();
      } });
  } },

  weiyan_ult: { cast(world, p) {
    const b = S(p).ult;
    p._wyUltUntil = world.time + b.dur; p._wyUltAtk = b.atk; p._wyCrit = b.crit;
    // vanish: monsters re-pick a target, enemy bots cannot pick him (vanishT / untargetable, the same stealth as Rei / Oren)
    p._wyHide = true; p.vanishT = b.dur; p.untargetable = true;
    p._wyReveal = (w) => reveal(w, p);
    for (const e of world.enemies) if (e.target === p) { e.target = null; e.retarget = 0; }
    floatLabel(world, p, 'SHADOW RAID', '#b8a8ff');
    world.particles.burst('smoke', p.x, p.y - 30, 10, { r: 34 });
    world.fx.ring(p.x, p.y, 10, 130, '#b8a8ff', 0.3, 6);
    sfx(world, 'dash', p.x, { vol: 0.6, pitch: 0.7 });
    shout(p, 'raid', 0.9, 1.5, true);
    const run = { revealed: false };
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, data: { after: 0 }, update(e, w, dt) {
      if (p.dead || p.downed || p.out) { reveal(w, p, true); e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      if (p._wyHide) { p.vanishT = Math.max(0.0001, b.dur - e.t); p.untargetable = true; } else run.revealed = true;
      e.data.after -= dt;
      if (p._wyHide && p.moving && e.data.after <= 0) { e.data.after = 0.12; w.fx.afterimage(`${p.hero.sprite}_1`, p.x, p.y, { h: p.height, flip: p.facing < 0, color: '#b8a8ff', dur: 0.28, alpha: 0.12 }); }
    }, end(e, w) { reveal(w, p, true); }, top(e, ctx) {
      // the ATK / Crit buff: a faint violet edge glow while it lasts; while hidden, drifting shadow motes
      const k = Math.min(1, e.t * 4) * Math.min(1, (b.dur - e.t) * 3), cy = p.y - p.height * 0.5;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, cy, 50, p._wyHide ? '#6a5aa8' : '#ff6a4a', 0.18 * k);
      if (p._wyHide) for (let i = 0; i < 5; i++) { const q = (e.t * 0.7 + i / 5) % 1; glow(ctx, p.x + Math.sin(i * 2.3 + e.t * 2) * 22, cy + 30 - q * 70, 5, '#b8a8ff', 0.5 * Math.sin(q * Math.PI) * k); }
      ctx.restore();
    } });
    return run;
  } },
};
