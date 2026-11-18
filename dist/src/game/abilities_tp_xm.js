// TIE PING + XUE MING (story heroes, MyTeam Warlords 2026-10-30): two NPCTOWN designs that join the army through the Explore
// story (profile.grantHero; data/heroes.js STORY_HEROES, unlock 'story'). Art: assets/src/tp_xm/install_tp_xm.py.
//
// TIE PING (tieping, class shieldman / SH, sword + shield; pet = a small black lamb, not in the kit yet)
//   tieping_basic  Sword Cut           = shield_basic (abilities_shield_job.js)
//   tieping_skill  Shield Bang Rally   bangs her shield: she and every ally within `r` get physical DEF +`pdef` (combat.js
//                                      _tpDefUntil / _tpDef) and move speed -`slow` (player.js _tpSlowUntil / _tpSlow) for `dur` s
//   tieping_ult    Ricochet Shield     throws her shield at the foe nearest the aim (<= range); it ricochets to the nearest
//                                      unhit foe within `bounceR`, `targets` foes in total; each takes base + perDef x DEF and
//                                      is STUNNED `stun` s; then the shield flies back to her hand
// XUE MING (xueming, class mage / AD, white-haired snow strategist with a feather fan)
//   xueming_basic  Snow Shard          = mageice_basic (abilities_mage.js; trait chill)
//   xueming_skill  Ice Spear           a straight ice spear flies `range` px along the aim and PIERCES the whole line: every foe
//                                      takes `dmg` magic (ice) and has `freezeChance` to be FROZEN `freeze` s
//   xueming_ult    Glowing Blizzard    a wide glowing blizzard (r) lands on the aim (<= reach) after `tel` s: every foe inside
//                                      takes `dmg` and is FROZEN `freeze` s; for `dur` s it keeps snowing: `stormDmg` every `tick` s
//                                      and a foe walking in is frozen too (once per cast)
// Written from the caster's team (targetsFor), random parts use rng (seeded in PvP).
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, applyStatus, hitLine, areaFoe } from './combat.js';
import { rng } from '../core/math.js';
import { glow, rgba, starPath } from '../core/render.js';
import { impactFx, sfx, floatLabel, handPos } from './abilities_fx.js';   // the ult name callout comes from player.fire
import { ABILITIES_SHIELD_JOB, defOf } from './abilities_shield_job.js';
import { ABILITIES_MAGE } from './abilities_mage.js';

const TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable && !(e.hp <= 0);
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
const chestY = (p) => p.y - (p.height || 100) * (p.scaleK || 1) * 0.45;
const foes = (w, p) => targetsFor(w, p.team || 'player').filter(live);
const areaFoes = (w, p) => targetsFor(w, p.team || 'player').filter(liveA);   // area hits: also vanish-hidden heroes (+ dealDamage aoe)
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
/** Same-team heroes (players + summoned allies) within r of p, p included. */
function alliesNear(world, p, r) {
  const out = [], team = p.team || 'player';
  for (const a of (world.players || []).concat(world.allies || [])) {
    if (gone(a) || (a.team || 'player') !== team || out.includes(a)) continue;
    if (a === p || Math.hypot(a.x - p.x, (a.y - p.y) / SQ * 0.5) <= r) out.push(a);
  }
  if (!out.includes(p) && !gone(p)) out.unshift(p);
  return out;
}
/** Aim point clamped to reach. */
function aimAt(p, aim, reach, dist) {
  let ax = aim && aim.x != null ? aim.x : p.x + Math.cos((aim && aim.angle) || 0) * dist, ay = aim && aim.y != null ? aim.y : p.y + Math.sin((aim && aim.angle) || 0) * dist;
  const dx = ax - p.x, dy = ay - p.y, dl = Math.hypot(dx, dy);
  if (dl > reach) { ax = p.x + dx / dl * reach; ay = p.y + dy / dl * reach; }
  return [ax, ay];
}
const aimAngle = (p, aim) => (aim && Number.isFinite(aim.angle) ? aim.angle : aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : (p.facing || 1) > 0 ? 0 : Math.PI);

// Iron Screen colours (steel + warm gold rim) and Snow Bright colours (ice blue + white + a little violet)
const IRON = { main: '#ffd36a', core: '#fff8e0', steel: '#c8d8f0', dark: '#3a2a10', blue: '#8ec8ff' };
const SNOW = { main: '#8fdcff', core: '#ffffff', alt: '#c8f0ff', violet: '#b9a8ff', dark: '#123a6a' };

/** The iron-screen shield: a rounded steel plate with a gold rim, a glowing boss and a spin squash `a`. */
function drawIronShield(ctx, x, y, r, a, k = 1) {
  ctx.save(); ctx.translate(x, y);
  glow(ctx, 0, 0, r * 2.8, IRON.main, 0.55 * k);
  glow(ctx, 0, 0, r * 1.6, '#ffb52a', 0.45 * k);
  ctx.rotate(a * 0.15); ctx.scale(Math.cos(a) * 0.4 + 0.6, 1);
  ctx.globalAlpha *= k;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const q = i * TAU / 8 + TAU / 16; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(q) * r, Math.sin(q) * r); }
  ctx.closePath();
  ctx.strokeStyle = '#3a2408'; ctx.lineWidth = 9; ctx.stroke();   // dark outline: reads on snow / bright maps too
  const pg = ctx.createLinearGradient(0, -r, 0, r); pg.addColorStop(0, '#f2f6ff'); pg.addColorStop(1, '#9aaac8');
  ctx.fillStyle = pg; ctx.fill(); ctx.strokeStyle = '#ffc23a'; ctx.lineWidth = 4.5; ctx.stroke();
  ctx.strokeStyle = '#6a7a98'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, TAU); ctx.stroke();
  for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(Math.cos(q) * r * 0.62, Math.sin(q) * r * 0.62); ctx.lineTo(Math.cos(q) * r * 0.92, Math.sin(q) * r * 0.92); ctx.stroke(); }
  ctx.fillStyle = '#ffd36a'; ctx.beginPath(); ctx.arc(0, 0, r * 0.26, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.save(); glow(ctx, x, y, r * 0.45, '#fff4c0', 0.6 * k); ctx.restore();
}

/** A six-armed glowing snowflake (r) at (x, y), turned by a. */
function snowflake(ctx, x, y, r, a, color, alpha) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, r * 0.12); ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const q = i * Math.PI / 3, c = Math.cos(q), s = Math.sin(q);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(c * r, s * r); ctx.stroke();
    const bx = c * r * 0.55, by = s * r * 0.55, b = r * 0.28;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(q + 0.7) * b, by + Math.sin(q + 0.7) * b);
    ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(q - 0.7) * b, by + Math.sin(q - 0.7) * b); ctx.stroke();
  }
  ctx.restore();
}

export const ABILITIES_TP_XM = {
  // ================================================================== TIE PING
  tieping_basic: { cast(world, p, aim) { return ABILITIES_SHIELD_JOB.shield_basic.cast(world, p, aim); } },

  tieping_skill: { cast(world, p) {
    const b = S(p).skill, until = world.time + b.dur;
    p.casting = Math.max(p.casting || 0, 0.25); p.poseF = 2; p.poseT = 0.45;
    const list = alliesNear(world, p, b.r), run = { allies: list.length, list, until };
    for (const a of list) {
      a._tpDefUntil = until; a._tpDef = b.pdef;
      a._tpSlowUntil = until; a._tpSlow = b.slow;
    }
    p._tpRally = run;
    floatLabel(world, p, `SHIELD BANG  DEF +${Math.round(b.pdef * 100)}%`, IRON.main); shout(p, 'rally', 0.9, 1.5, true);
    sfx(world, 'shield', p.x, { pitch: 0.75, vol: 0.7 }); sfx(world, 'hit_heavy', p.x, { pitch: 0.7, vol: 0.5 }); sfx(world, 'blessing', p.x, { pitch: 1.1, vol: 0.35 });
    world.shake && world.shake(5, 0.15);
    world.fx.flashScreen('#fff2c0', 0.12, 0.18);
    // the BANG: three gold shock rings out to the rally radius + a burst of sparks at the shield
    world.fx.ring(p.x, p.y, 10, b.r, IRON.main, 0.45, 10);
    world.fx.ring(p.x, p.y, 10, b.r * 0.7, IRON.core, 0.35, 6);
    world.fx.ring(p.x, p.y, 20, b.r * 1.05, IRON.blue, 0.6, 4);
    world.fx.light(p.x, chestY(p), b.r * 1.6, IRON.main, 0.5, 0.9);
    world.particles.burst('spark', p.x + (p.facing || 1) * 24, chestY(p), 26, { colors: ['#ffffff', IRON.main, IRON.steel], speed: 2.4 });
    world.particles.burst('holy', p.x, chestY(p), 12, { r: 40, colors: ['#ffffff', IRON.main] });
    // the rally wave on the ground (fast expanding disc with the bang lines)
    spawnEffect(world, { x: p.x, y: p.y, life: 0.6, data: { x: p.x, y: p.y }, ground(e, ctx) {
      const u = e.t / e.life, R = b.r * (0.2 + 0.8 * Math.sqrt(u)), k = 1 - u, D = e.data;
      ctx.save(); ctx.translate(D.x, D.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, R * 0.4, 0, 0, R);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.8, rgba(IRON.main, 0.25 * k)); g.addColorStop(1, rgba(IRON.core, 0.55 * k));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(IRON.core, 0.8 * k); ctx.lineWidth = 3;
      for (let i = 0; i < 12; i++) { const q = i * TAU / 12; ctx.beginPath(); ctx.moveTo(Math.cos(q) * R * 0.6, Math.sin(q) * R * 0.6); ctx.lineTo(Math.cos(q) * R * 0.95, Math.sin(q) * R * 0.95); ctx.stroke(); }
      ctx.restore();
    } });
    // on every rallied hero: a glowing iron-screen dome (gold hex rim, turning) for the whole buff + slow-step dust
    for (const a of list) {
      if (a._tpFx && !a._tpFx.dead) a._tpFx.t = a._tpFx.life;
      a._tpFx = spawnEffect(world, { x: a.x, y: a.y, life: b.dur, topLayer: true, update(e, w) {
        if (gone(a) || !(a._tpDefUntil > w.time)) { e.t = e.life; return; }
        e.x = a.x; e.y = a.y;
        if (a.moving && Math.random() < 0.15) w.particles.emit('dust', a.x, a.y, { n: 1 });
      }, ground(e, ctx) {
        const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 2);
        ctx.save(); ctx.translate(a.x, a.y + 2); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = rgba('#c88a10', 0.7 * k); ctx.lineWidth = 5;
        ctx.beginPath(); for (let i = 0; i <= 6; i++) { const q = i * TAU / 6 + e.t * 0.6; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(q) * 48, Math.sin(q) * 48); } ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, 0, 0, 70, IRON.main, 0.45 * k);
        ctx.strokeStyle = rgba(IRON.main, 0.85 * k); ctx.lineWidth = 3;
        ctx.beginPath(); for (let i = 0; i <= 6; i++) { const q = i * TAU / 6 + e.t * 0.6; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(q) * 48, Math.sin(q) * 48); } ctx.stroke();
        ctx.restore();
      }, top(e, ctx) {
        const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 2), h = (a.height || 100), cy = a.y - h * 0.48, R = h * 0.66;
        const pulse = 0.85 + 0.15 * Math.sin(e.t * 5);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(a.x, cy, R * 0.55, a.x, cy, R);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.82, rgba(IRON.main, 0.14 * k * pulse)); g.addColorStop(1, rgba(IRON.core, 0.38 * k * pulse));
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(a.x, cy, R * 0.78, R, 0, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = rgba('#d89a20', 0.45 * k * pulse); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(a.x, cy, R * 0.78, R, 0, 0, TAU); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = rgba(IRON.main, 0.55 * k); ctx.lineWidth = 1.6;
        for (let i = 0; i < 6; i++) {   // turning hex plates on the dome
          const q = e.t * 0.9 + i * Math.PI / 3, q2 = q + Math.PI / 3;
          ctx.beginPath(); ctx.moveTo(a.x + Math.cos(q) * R * 0.78, cy + Math.sin(q) * R); ctx.lineTo(a.x + Math.cos(q2) * R * 0.78, cy + Math.sin(q2) * R); ctx.stroke();
        }
        // a small gold shield sigil over the head
        const sy = a.y - h * 1.12 + Math.sin(e.t * 3) * 3;
        glow(ctx, a.x, sy, 22, IRON.main, 0.6 * k);
        ctx.fillStyle = rgba(IRON.core, 0.9 * k);
        ctx.beginPath(); ctx.moveTo(a.x, sy - 11); ctx.lineTo(a.x + 9, sy - 6); ctx.lineTo(a.x + 7, sy + 5); ctx.lineTo(a.x, sy + 11); ctx.lineTo(a.x - 7, sy + 5); ctx.lineTo(a.x - 9, sy - 6); ctx.closePath(); ctx.fill();
        ctx.restore();
      }, lights(e, L) { L.add(a.x, a.y - 40, 160, { color: IRON.main, intensity: 0.3, glow: 0.25 }); } });
    }
    return run;
  } },

  tieping_ult: { cast(world, p, aim) {
    const b = S(p).ult, dmg = b.base + b.perDef * defOf(p);
    const [ax, ay] = aimAt(p, aim, b.range, b.range * 0.6);
    let first = null, bd = Infinity;
    for (const o of foes(world, p)) {
      if (Math.hypot(o.x - p.x, o.y - p.y) > b.range + (o.r || 0)) continue;
      const d = Math.hypot(o.x - ax, o.y - ay); if (d < bd) { bd = d; first = o; }
    }
    const a0 = first ? Math.atan2(first.y - p.y, first.x - p.x) : aimAngle(p, aim);
    if (Math.abs(Math.cos(a0)) > 0.15) p.facing = Math.cos(a0) > 0 ? 1 : -1;
    p.casting = Math.max(p.casting || 0, 0.3); p.poseF = 3; p.poseT = 0.4;
    const run = { dmg: Math.round(dmg), hits: 0, targets: [], stunned: [], back: false };
    p._tpRicochet = run;
    shout(p, 'ricochet', 1, 1.6, true);
    sfx(world, 'whoosh', p.x, { pitch: 0.8, vol: 0.6 }); sfx(world, 'shield', p.x, { pitch: 1.2, vol: 0.5 });
    world.fx.flashScreen(IRON.main, 0.08, 0.15);
    const x0 = p.x + (p.facing || 1) * 26, y0 = chestY(p), trail = [];
    spawnEffect(world, { x: x0, y: p.y, life: 6, topLayer: true, data: { x: x0, y: y0, tgt: first, hit: new Set(), dirA: a0, flew: 0, spin: 0 }, update(e, w, dt) {
      const st = dt || 1 / 60, D = e.data;
      D.spin += st * 22;
      let tx, ty;
      if (D.tgt && !(D.bounced ? liveA : live)(D.tgt)) D.tgt = null;   // bounce legs = area (stealth rule): may chase a vanish-hidden hero
      if (D.tgt) { tx = D.tgt.x; ty = hy(D.tgt); }
      else if (!run.back && !run.hits) {   // nobody to hit: fly straight out along the aim, then come back
        tx = D.x + Math.cos(D.dirA) * 100; ty = D.y + Math.sin(D.dirA) * 50;
        if (D.flew > b.range) run.back = true;
      } else run.back = true;
      if (run.back) {
        if (gone(p)) { e.t = e.life; return; }
        tx = p.x; ty = chestY(p);
      }
      const dx = tx - D.x, dy = ty - D.y, dl = Math.hypot(dx, dy) || 1, mv = b.speed * st * (run.back ? 1.15 : 1);
      if (dl <= mv) { D.x = tx; D.y = ty; } else { D.x += dx / dl * mv; D.y += dy / dl * mv; }
      D.flew += Math.min(mv, dl); e.x = D.x; e.y = D.tgt ? D.tgt.y : D.y + 50;
      trail.push({ x: D.x, y: D.y }); if (trail.length > 12) trail.shift();
      if (Math.random() < 0.6) w.particles.emit('spark', D.x, D.y, { n: 1, colors: ['#ffffff', IRON.main] });
      if (run.back) { if (dl <= mv + 4) { e.t = e.life; p.poseF = 2; p.poseT = 0.2; sfx(w, 'shield', p.x, { pitch: 1.5, vol: 0.3 }); } return; }
      if (D.tgt && dl <= mv + 8 + (D.tgt.r || 0) * 0.5) {
        const t = D.tgt; D.hit.add(t);
        const dealt = dealDamage(w, t, dmg, { source: p, kind: 'phys', isUlt: true, heavy: true, flatPower: true, aoe: !!D.bounced, color: IRON.main, kx: dx / dl, ky: dy / dl, knockback: 20 });
        applyStatus(t, { stun: b.stun, source: p });
        run.hits++; run.targets.push(t); if (t.status && (t.status.stun > 0)) run.stunned.push(t);
        void dealt;
        impactFx(w, t.x, hy(t), IRON.core, 1.5);
        w.particles.burst('spark', t.x, hy(t), 16, { colors: ['#ffffff', IRON.main, IRON.steel], speed: 2 });
        w.fx.ring(t.x, t.y, 6, 90, IRON.main, 0.3, 6);
        w.fx.light(t.x, hy(t), 220, IRON.main, 0.35, 0.9);
        w.shake && w.shake(4, 0.1);
        sfx(w, 'hit_heavy', t.x, { pitch: 1 + run.hits * 0.12, vol: 0.5 }); sfx(w, 'shield', t.x, { pitch: 1.3 + run.hits * 0.1, vol: 0.4 });
        // stun stars circling the head for the stun time
        spawnEffect(w, { x: t.x, y: t.y, life: b.stun, topLayer: true, update(se) { if (!live(t)) se.t = se.life; else { se.x = t.x; se.y = t.y; } }, top(se, ctx) {
          const k = Math.min(1, (se.life - se.t) * 3), y = t.y - (t.height || 80) * 1.02;
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 3; i++) {
            const q = se.t * 5 + i * TAU / 3, sx = t.x + Math.cos(q) * 22, sy = y + Math.sin(q) * 6;
            glow(ctx, sx, sy, 12, IRON.main, 0.6 * k); ctx.fillStyle = rgba('#fff4c0', k); starPath(ctx, sx, sy, 6, 0.45, 5, q); ctx.fill();
          }
          ctx.restore();
        } });
        // next foe: the nearest one not hit yet within bounceR
        D.tgt = null;
        if (run.hits < b.targets) {
          let best = null, bb = b.bounceR;
          for (const o of areaFoes(w, p)) { if (D.hit.has(o)) continue; const d = Math.hypot(o.x - t.x, o.y - t.y); if (d < bb) { bb = d; best = o; } }
          D.tgt = best; D.bounced = true;
        }
        if (!D.tgt) run.back = true;
      }
    }, top(e, ctx) {
      const D = e.data;
      ctx.save(); ctx.lineCap = 'round';
      for (let i = 1; i < trail.length; i++) {   // a solid amber ribbon first (visible on bright maps)
        const q = i / trail.length;
        ctx.strokeStyle = rgba('#e89a1a', 0.5 * q); ctx.lineWidth = 18 * q;
        ctx.beginPath(); ctx.moveTo(trail[i - 1].x, trail[i - 1].y); ctx.lineTo(trail[i].x, trail[i].y); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i < trail.length; i++) {
        const q = i / trail.length;
        ctx.strokeStyle = rgba(IRON.main, 0.45 * q); ctx.lineWidth = 34 * q;
        ctx.beginPath(); ctx.moveTo(trail[i - 1].x, trail[i - 1].y); ctx.lineTo(trail[i].x, trail[i].y); ctx.stroke();
        ctx.strokeStyle = rgba('#ffffff', 0.5 * q); ctx.lineWidth = 8 * q; ctx.stroke();
      }
      ctx.restore();
      drawIronShield(ctx, D.x, D.y, b.size, D.spin, 1);
    }, lights(e, L) { L.add(e.data.x, e.data.y, 200, { color: IRON.main, intensity: 0.55, glow: 0.45 }); } });
    return run;
  } },

  // ================================================================== XUE MING
  xueming_basic: { cast(world, p, aim) { return ABILITIES_MAGE.mageice_basic.cast(world, p, aim); } },

  xueming_skill: { cast(world, p, aim) {
    const b = S(p).skill, a = aimAngle(p, aim), ca = Math.cos(a), sa = Math.sin(a);
    if (Math.abs(ca) > 0.15) p.facing = ca > 0 ? 1 : -1;
    p.casting = Math.max(p.casting || 0, 0.25); p.poseF = 3; p.poseT = 0.35;
    const m = handPos(p, a), run = { hits: 0, frozen: 0, list: [], frozenList: [] };
    p._xmSpear = run;
    floatLabel(world, p, 'ICE SPEAR', SNOW.alt); shout(p, 'spear', 0.7, 1.3);
    sfx(world, 'ice', p.x, { pitch: 0.8, vol: 0.55 }); sfx(world, 'whoosh', p.x, { pitch: 1.3, vol: 0.4 });
    world.fx.light(m.x, m.y - m.z, 200, SNOW.main, 0.3, 0.8);
    world.particles.burst('spark', m.x, m.y - m.z, 12, { colors: ['#ffffff', SNOW.alt, SNOW.main], speed: 1.6 });
    const life = b.range / b.speed, hit = new Set(), trail = [];
    spawnEffect(world, { x: m.x, y: m.y, life, topLayer: true, data: { gx: m.x, gy: m.y, z: m.z }, update(e, w, dt) {
      const st = dt || 1 / 60, D = e.data, px = D.gx, py = D.gy;
      D.gx += ca * b.speed * st; D.gy += sa * b.speed * st * 0.8; e.x = D.gx; e.y = D.gy;
      trail.push({ x: D.gx, y: D.gy - D.z }); if (trail.length > 14) trail.shift();
      const hs = hitLine(w, p, px, py, D.gx, D.gy, b.width, b.dmg, { exclude: hit, kind: 'ice', dmgType: 'magic', isSkill: true, color: SNOW.main, projectile: true });
      for (const t of hs) {
        run.hits++; run.list.push(t);
        if (rng.next() < b.freezeChance) {
          applyStatus(t, { freeze: b.freeze, source: p });
          if (t.status && t.status.freeze > 0) { run.frozen++; run.frozenList.push(t); }
          w.fx.ring(t.x, t.y, 8, 70, SNOW.alt, 0.35, 5);
          w.particles.burst('ice', t.x, hy(t), 10, { r: 26 });
        }
        impactFx(w, t.x, hy(t), SNOW.alt, 1.1);
        w.particles.burst('spark', t.x, hy(t), 10, { colors: ['#ffffff', SNOW.alt, SNOW.main], speed: 1.5 });
        sfx(w, 'ice', t.x, { pitch: 1.2 + run.hits * 0.08, vol: 0.35 });
      }
      if (Math.random() < 0.8) w.particles.emit('ice', D.gx - ca * 30, D.gy - D.z + (Math.random() - 0.5) * 14, { n: 1, speed: 0.3 });
    }, top(e, ctx) {
      const D = e.data, x = D.gx, y = D.gy - D.z, k = Math.min(1, (e.life - e.t) * 8), ang = Math.atan2(sa * 0.8, ca);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 1; i < trail.length; i++) {   // a solid blue wake first (visible on snow maps)
        const q = i / trail.length;
        ctx.strokeStyle = rgba('#2f86f0', 0.45 * q * k); ctx.lineWidth = 14 * q;
        ctx.beginPath(); ctx.moveTo(trail[i - 1].x, trail[i - 1].y); ctx.lineTo(trail[i].x, trail[i].y); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i < trail.length; i++) {   // frosty glowing wake
        const q = i / trail.length;
        ctx.strokeStyle = rgba(SNOW.main, 0.35 * q * k); ctx.lineWidth = 22 * q;
        ctx.beginPath(); ctx.moveTo(trail[i - 1].x, trail[i - 1].y); ctx.lineTo(trail[i].x, trail[i].y); ctx.stroke();
        ctx.strokeStyle = rgba('#ffffff', 0.5 * q * k); ctx.lineWidth = 5 * q; ctx.stroke();
      }
      glow(ctx, x, y, 80, '#4aa8ff', 0.5 * k); glow(ctx, x, y, 26, '#ffffff', 0.45 * k);
      ctx.translate(x, y); ctx.rotate(ang); ctx.scale(1.7, 1.7);
      // the spear: a long crystal shaft + a big faceted ice head
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha *= k;
      const sg = ctx.createLinearGradient(-90, 0, 0, 0); sg.addColorStop(0, rgba(SNOW.main, 0)); sg.addColorStop(1, rgba('#e8f8ff', 0.95));
      ctx.fillStyle = '#123a7a'; ctx.fillRect(-60, -4, 62, 8);
      ctx.fillStyle = sg; ctx.fillRect(-90, -3, 92, 6);
      ctx.beginPath(); ctx.moveTo(40, 0); ctx.lineTo(4, -11); ctx.lineTo(-6, 0); ctx.lineTo(4, 11); ctx.closePath();
      ctx.strokeStyle = '#123a7a'; ctx.lineWidth = 4; ctx.stroke();   // deep-blue outline
      const hg = ctx.createLinearGradient(-6, 0, 40, 0); hg.addColorStop(0, '#7fc8ff'); hg.addColorStop(1, '#f2fbff');
      ctx.fillStyle = hg; ctx.fill(); ctx.strokeStyle = '#4aa8ff'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.moveTo(38, 0); ctx.lineTo(6, -5); ctx.lineTo(2, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#bfe8ff'; ctx.lineWidth = 2;   // little frost fins
      ctx.beginPath(); ctx.moveTo(-10, -3); ctx.lineTo(-22, -12); ctx.moveTo(-10, 3); ctx.lineTo(-22, 12); ctx.moveTo(-30, -3); ctx.lineTo(-40, -9); ctx.moveTo(-30, 3); ctx.lineTo(-40, 9); ctx.stroke();
      ctx.restore();
    }, lights(e, L) { L.add(e.data.gx, e.data.gy - e.data.z, 180, { color: SNOW.main, intensity: 0.5, glow: 0.4 }); } });
    return run;
  } },

  xueming_ult: { cast(world, p, aim) {
    const b = S(p).ult;
    let [cx, cy] = aimAt(p, aim, b.reach, b.reach * 0.6);
    if (world.clampPoint) { const c = world.clampPoint(cx, cy); if (c) { cx = c.x; cy = c.y; } }
    p.casting = Math.max(p.casting || 0, 0.4); p.poseF = 3; p.poseT = 0.6;
    shout(p, 'blizzard', 1, 1.8, true);
    world.fx.telegraphCircle(cx, cy, b.r, b.tel, { color: SNOW.main, team: 'player', alpha: 0.7 });
    sfx(world, 'ice', cx, { pitch: 0.6, vol: 0.6 }); sfx(world, 'whoosh', cx, { pitch: 0.6, vol: 0.5 });
    const run = { x: cx, y: cy, frozen: [], hits: 0, ticks: 0, dealt: 0 };
    p._xmBlizzard = run;
    const flakes = [];   // fixed snow layout per cast: [x, phase, speed, size, drift]
    for (let i = 0; i < 70; i++) flakes.push([(rng.next() * 2 - 1) * b.r, rng.next(), 0.5 + rng.next() * 0.7, 3 + rng.next() * 6, rng.next() * TAU]);
    const life = b.tel + b.dur + 0.6, frozenSet = new Set();
    const inside = (t) => { const rr = b.r + (t.r || 0), ex = (t.x - cx) / rr, ey = (t.y - cy) / (rr * SQ * 1.5); return ex * ex + ey * ey <= 1; };
    const freezeIt = (w, t) => {
      if (frozenSet.has(t)) return;
      frozenSet.add(t); applyStatus(t, { freeze: b.freeze, source: p });
      if (t.status && t.status.freeze > 0) run.frozen.push(t);
      w.particles.burst('spark', t.x, hy(t), 10, { colors: ['#ffffff', SNOW.alt, SNOW.violet], speed: 1.3 });
      // a glowing ice crystal shell around the frozen foe
      spawnEffect(w, { x: t.x, y: t.y, life: b.freeze, topLayer: true, update(se) { if (!live(t) || !(t.status && t.status.freeze > 0)) se.t = se.life; else { se.x = t.x; se.y = t.y; } }, top(se, ctx) {
        const k = Math.min(1, se.t * 6) * Math.min(1, (se.life - se.t) * 3), h = t.height || 80, R = Math.max(30, (t.r || 24) * 1.3);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glow(ctx, t.x, t.y - h * 0.45, h * 0.7, SNOW.main, 0.35 * k);
        ctx.strokeStyle = rgba(SNOW.alt, 0.8 * k); ctx.lineWidth = 2; ctx.fillStyle = rgba(SNOW.main, 0.12 * k);
        ctx.beginPath(); ctx.moveTo(t.x, t.y - h * 1.05); ctx.lineTo(t.x + R, t.y - h * 0.6); ctx.lineTo(t.x + R * 0.8, t.y); ctx.lineTo(t.x - R * 0.8, t.y); ctx.lineTo(t.x - R, t.y - h * 0.6); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(t.x, t.y - h * 1.05); ctx.lineTo(t.x + R * 0.2, t.y); ctx.stroke();
        ctx.restore();
      } });
    };
    spawnEffect(world, { x: cx, y: cy, life, data: { landed: false, next: 0 }, update(e, w) {
      const d = e.data;
      if (!d.landed && e.t >= b.tel) {
        d.landed = true; d.next = e.t + b.tick;
        for (const t of areaFoes(w, p)) {
          if (!inside(t)) continue;
          run.hits++; run.dealt += dealDamage(w, t, b.dmg, { source: p, kind: 'ice', dmgType: 'magic', isUlt: true, aoe: true, color: SNOW.main, from: { x: cx, y: cy } }) || 0;
          freezeIt(w, t);
        }
        w.fx.ring(cx, cy, 20, b.r, SNOW.alt, 0.6, 12);
        w.fx.ring(cx, cy, 10, b.r * 0.6, '#ffffff', 0.45, 6);
        w.fx.ring(cx, cy, 30, b.r * 1.15, SNOW.violet, 0.8, 4);
        w.fx.light(cx, cy - 60, b.r * 2.6, SNOW.main, 0.8, 1);
        w.fx.flashScreen('#e8f8ff', 0.18, 0.28);
        w.shake && w.shake(6, 0.2);
        sfx(w, 'ice', cx, { vol: 0.8, pitch: 0.7 }); sfx(w, 'thunder', cx, { vol: 0.3, pitch: 1.6 });
      }
      if (d.landed && e.t < b.tel + b.dur) {
        while (e.t >= d.next) {
          d.next += b.tick; run.ticks++;
          for (const t of areaFoes(w, p)) {
            if (!inside(t)) continue;
            run.dealt += dealDamage(w, t, b.stormDmg, { source: p, kind: 'ice', dmgType: 'magic', isUlt: true, isDot: true, proc: true, crit: false, aoe: true, color: SNOW.main, noFx: true }) || 0;
            freezeIt(w, t);   // a foe walking into the storm freezes too (once per cast)
          }
        }
        if (Math.random() < 0.6) w.particles.emit('ice', cx + (rng.next() * 2 - 1) * b.r, cy + (rng.next() * 2 - 1) * b.r * SQ - 40 - rng.next() * 120, { n: 1, speed: 0.4 });
      }
    }, ground(e, ctx) {
      const landed = e.t >= b.tel, k = landed ? Math.min(1, (e.t - b.tel) * 4) * Math.min(1, (life - e.t) * 1.6) : e.t / b.tel * 0.5;
      const pulse = 0.85 + 0.15 * Math.sin(e.t * 4);
      ctx.save(); ctx.translate(cx, cy); ctx.scale(1, SQ * 1.5);   // the same ellipse as the hit test (vertical radius 0.75 r)
      // solid layer first (a cold blue tint, deep-blue rim + rune): it reads on snow / bright maps, where pure glow washes out
      ctx.fillStyle = rgba('#2a7ae0', 0.2 * k); ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba('#1a4aa8', 0.75 * k); ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
      snowflake(ctx, 0, 0, b.r * 0.7, e.t * 0.4, '#2a6ad8', 0.5 * k);
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, b.r * 0.05, 0, 0, b.r);
      g.addColorStop(0, rgba('#ffffff', 0.45 * k * pulse)); g.addColorStop(0.45, rgba(SNOW.main, 0.32 * k)); g.addColorStop(0.85, rgba(SNOW.violet, 0.18 * k)); g.addColorStop(1, rgba(SNOW.main, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(SNOW.alt, 0.8 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.45 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, b.r * 0.82, 0, TAU); ctx.stroke();
      // a big turning snowflake rune on the ground + small flakes on the rim
      snowflake(ctx, 0, 0, b.r * 0.7, e.t * 0.4, rgba(SNOW.alt, 1), 0.55 * k);
      for (let i = 0; i < 12; i++) { const q = -e.t * 0.6 + i * TAU / 12; snowflake(ctx, Math.cos(q) * b.r * 0.91, Math.sin(q) * b.r * 0.91, 10, e.t * 2 + i, '#ffffff', 0.7 * k); }
      ctx.restore();
    }, top(e, ctx) {
      if (e.t < b.tel) return;
      const k = Math.min(1, (e.t - b.tel) * 4) * Math.min(1, (life - e.t) * 1.6), H = 260;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, cx, cy - H * 0.45, b.r * 0.9, SNOW.main, 0.22 * k);
      // swirling wind bands
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const q = e.t * (1.6 + i * 0.3) + i * 1.7, yy = cy - 30 - i * 50;
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = rgba(i % 2 ? '#3a8af0' : '#7a6af0', 0.45 * k); ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(cx, yy, b.r * (0.85 - i * 0.12), 22, 0, q, q + 2.2); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = rgba(i % 2 ? SNOW.alt : SNOW.violet, 0.4 * k); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(cx, yy, b.r * (0.85 - i * 0.12), 22, 0, q, q + 2.2); ctx.stroke();
      }
      // falling glowing snow (drifting) inside the storm column
      for (const [fx0, ph, sp, sz, dr] of flakes) {
        const u = (ph + e.t * sp) % 1, x = cx + fx0 * (0.9 + 0.1 * Math.sin(e.t * 2 + dr)) + Math.sin(e.t * 3 + dr) * 18, y = cy - H * (1 - u) + (fx0 / b.r) * 20;
        const a = Math.min(1, u * 4) * Math.min(1, (1 - u) * 4) * k;
        glow(ctx, x, y, sz * 2.4, '#4aa8ff', 0.4 * a);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = rgba('#ffffff', 0.95 * a); ctx.strokeStyle = rgba('#2a6ad8', 0.8 * a); ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, sz * 0.5, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
      }
      // three light pillars
      for (let i = 0; i < 3; i++) {
        const px = cx + (i - 1) * b.r * 0.55, s = 0.5 + 0.5 * Math.sin(e.t * 3 + i * 2);
        const g2 = ctx.createLinearGradient(px, cy - H, px, cy);
        g2.addColorStop(0, rgba(SNOW.main, 0)); g2.addColorStop(1, rgba('#ffffff', 0.18 * k * s));
        ctx.fillStyle = g2; ctx.fillRect(px - 14, cy - H, 28, H);
      }
      ctx.restore();
    }, lights(e, L) { if (e.t >= b.tel) L.add(cx, cy - 40, b.r * 2.2, { color: SNOW.main, intensity: 0.55, glow: 0.35 }); } });
    return run;
  } },
};
