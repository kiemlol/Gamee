// JIANG WEI (C009, class bomber, code BM; MyTeam Warlords 2026-10-24). Art = c009_jiangwei #7 (assets/src/shu8).
// User kit: "อาชีพ ระเบิด มีสกิลเพิ่มพลังโจมตี 15% และระยะการโจมตี*2 10วินาที อัลติปาระเบิดรุนแรงสีรุ้งเรืองแสง ติดมึนงงเป็นหมู่".
//   jiangwei_basic  Bomb Toss         the bomber's lobbed bomb (abilities_bomber_job.js), range x rangeMul while Battle Plan is on
//   jiangwei_skill  Battle Plan       for `dur` s: +atk ATK (buffs.dmg) and basic-attack range x `rangeMul`; a teal strategist aura
//   jiangwei_ult    Prism Thunderbomb  one huge glowing RAINBOW bomb lobbed at the foe cluster near the aim point: `dmg` to every
//                                    foe within `r` and STUN them all for `stun` s (bosses keep their ccResist), rainbow shock rings
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { lob, explode, foesNear, foesNearA, freeThrowPoint, foeAt } from './abilities_bomber_job.js';

const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const TAU = Math.PI * 2;
const RAINBOW = ['#ff4a5a', '#ffa03a', '#ffe14a', '#5ae07a', '#4ac0ff', '#8a6aff', '#ff6ae0'];
const gone = (p) => !p || p.dead || p.downed || p.out;

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** Battle Plan on: basic range multiplier (1 when off). */
export function jwRangeMul(world, p) { return (p._jwPlanUntil > world.time ? (S(p).skill.rangeMul || 2) : 1) * (p._zjRangeUntil > world.time ? p._zjRange || 1 : 1); }   // x C082 Zhu Jun's team range banner

/** The rainbow bomb: a big black ball wrapped in shifting rainbow light. */
function drawPrismBomb(ctx, x, y, r, t) {
  ctx.save();
  const c = RAINBOW[Math.floor(t * 12) % RAINBOW.length];
  glow(ctx, x, y, r * 3, c, 0.7);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) { ctx.strokeStyle = rgba(RAINBOW[(Math.floor(t * 12) + i * 2) % RAINBOW.length], 0.8); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * (1.25 + i * 0.25), t * 6 + i, t * 6 + i + 2.2); ctx.stroke(); }
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#1e1a22'; ctx.strokeStyle = '#0a0608'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = rgba(c, 0.55); ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, TAU); ctx.fill();
  glow(ctx, x + r * 0.6, y - r * 1.4, 14 + Math.sin(t * 40) * 4, '#ffffff', 0.9);
  ctx.restore();
}

export const ABILITIES_JIANGWEI = {
  jiangwei_basic: { cast(world, p, aim) {
    const b = S(p).basic, T = p.hero.trait || {}, a = aim.angle || 0, range = b.range * jwRangeMul(world, p);
    const fp = freeThrowPoint(p, aim, range);   // a player throws where he aims (the ground too); bots lock on (abilities_bomber_job.js)
    let tgt = null, best = Infinity;
    if (!fp) for (const o of targetsFor(world, p.team || 'player')) {
      if (!live(o)) continue;
      const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy);
      if (d > range) continue;
      let da = Math.abs(Math.atan2(dy, dx) - a); if (da > Math.PI) da = TAU - da;
      if (da < 0.6 && da * 300 + d < best) { best = da * 300 + d; tgt = o; }
    }
    const tx = fp ? fp.x : tgt ? tgt.x : p.x + Math.cos(a) * range, ty = fp ? fp.y : tgt ? tgt.y : p.y + Math.sin(a) * range * 0.8;
    if (Math.abs(tx - p.x) > 4) p.facing = tx > p.x ? 1 : -1;
    lob(world, p, tx, ty, b.flight * (range > b.range ? 1.35 : 1), (w) => {
      if (fp) tgt = foeAt(w, p, tx, ty, T.splashR || 90);   // free throw: whoever stands where it lands takes the main hit
      const x = tgt && live(tgt) ? tgt.x : tx, y = tgt && live(tgt) ? tgt.y : ty;
      explode(w, p, x, y, T.splashR || 90, b.dmg, { main: tgt && live(tgt) ? tgt : null, splash: T.splash != null ? T.splash : 0.6, knockback: 18 });
    });
    sfx(world, 'slash', p.x, { vol: 0.3, pitch: 1.4 });
  } },

  jiangwei_skill: { cast(world, p) {
    const b = S(p).skill;
    p._jwPlanUntil = world.time + b.dur;
    const B = p.buffs && p.buffs.dmg;
    if (B) { B.v = Math.max(B.t > 0 ? B.v : 0, b.atk); B.t = Math.max(B.t, b.dur); }
    floatLabel(world, p, 'BATTLE PLAN', '#5ae0c0');
    world.fx.ring(p.x, p.y, 10, 140, '#5ae0c0', 0.4, 6);
    world.particles.burst('spark', p.x, p.y - 40, 16, { colors: ['#5ae0c0', '#ffffff', '#ffe14a'], speed: 1.1 });
    sfx(world, 'blessing', p.x, { vol: 0.4, pitch: 1.3 });
    shout(p, 'plan', 0.7, 1.4);
    if (p._jwAura && !p._jwAura.dead) p._jwAura.t = p._jwAura.life;
    p._jwAura = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, update(e) { if (gone(p) || p._jwAura !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
      ground(e, ctx) {
        if (p._jwAura !== e) return;
        // a turning teal trigram ring under his feet (the strategist's plan)
        const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 3);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = rgba('#5ae0c0', 0.5 * k); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, 48, 18, 0, 0, TAU); ctx.stroke();
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + e.t * 1.2; ctx.fillStyle = rgba(i % 2 ? '#ffe14a' : '#5ae0c0', 0.7 * k); ctx.fillRect(p.x + Math.cos(a) * 48 - 4, p.y + Math.sin(a) * 18 - 2, 8, 4); }
        ctx.restore();
      }, lights(e, L) { if (p._jwAura === e) L.add(p.x, p.y - 30, 160, { color: '#5ae0c0', intensity: 0.35, glow: 0.2 }); } });
  } },

  jiangwei_ult: { cast(world, p, aim) {
    const b = S(p).ult;
    let ax = aim && aim.x != null ? aim.x : p.x + Math.cos(aim.angle || 0) * b.reach * 0.7, ay = aim && aim.y != null ? aim.y : p.y + Math.sin(aim.angle || 0) * b.reach * 0.6;
    const d0 = Math.hypot(ax - p.x, ay - p.y); if (d0 > b.reach) { ax = p.x + (ax - p.x) * b.reach / d0; ay = p.y + (ay - p.y) * b.reach / d0; }
    const near = foesNear(world, p, ax, ay, b.r * 1.4);
    if (near.length) { ax = near.reduce((s, o) => s + o.x, 0) / near.length; ay = near.reduce((s, o) => s + o.y, 0) / near.length; }
    if (Math.abs(ax - p.x) > 4) p.facing = ax > p.x ? 1 : -1;
    p.casting = Math.max(p.casting || 0, 0.35); p.poseF = 3; p.poseT = 0.4;
    floatLabel(world, p, 'PRISM THUNDERBOMB', '#ffe14a'); shout(p, 'prism', 0.9, 1.5, true);
    const run = { landed: false, hits: 0, stunned: 0 };
    lob(world, p, ax, ay, b.flight, (w) => {
      run.landed = true;
      for (const f of foesNearA(w, p, ax, ay, b.r)) {
        dealDamage(w, f, b.dmg, { source: p, kind: 'phys', isUlt: true, knockback: b.knockback || 40, color: '#ffe14a', stun: b.stun, aoe: true });
        run.hits++; if (f.status && f.status.stun > 0) run.stunned++;
      }
      // rainbow shock rings + a big prismatic flash
      RAINBOW.forEach((c, i) => w.fx.ring(ax, ay, 10 + i * 6, b.r * (0.75 + i * 0.06), c, 0.45, 7 + i));
      w.fx.light(ax, ay - 20, b.r * 3, '#ffffff', 0.8, 0.5);
      if (w.fx.flashScreen) w.fx.flashScreen('#fff6c0', 0.16, 0.25);
      w.particles.burst('spark', ax, ay - 20, 40, { colors: RAINBOW, speed: 2.2, r: 30 });
      impactFx(w, ax, ay - 20, '#ffe14a', 2.2);
      sfx(w, 'explosion', ax, { vol: 0.5, pitch: 0.85 });
      w.shake(7, 0.3);
      // dizzy stars over every stunned foe for the stun time
      spawnEffect(w, { x: ax, y: ay, life: b.stun, topLayer: true, top(e, ctx) {
        for (const f of foesNear(w, p, ax, ay, b.r * 1.6)) {
          if (!(f.status && f.status.stun > 0)) continue;
          const hy = f.y - (f.height || 80) * (f.scaleK || 1) - 12;
          for (let i = 0; i < 3; i++) { const a = e.t * 5 + i * TAU / 3; ctx.fillStyle = RAINBOW[(i * 2 + Math.floor(e.t * 6)) % RAINBOW.length]; ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * 16, hy + Math.sin(a) * 5, 4, 0, TAU); ctx.fill(); }
        }
      } });
    }, 18, drawPrismBomb);
    sfx(world, 'slash', p.x, { vol: 0.4, pitch: 0.9 });
    return run;
  } },
};
