// V2 monster/boss attack effects (GDD_V2 §4), shared by enemy_ai_v2.js and bosses_v2.js:
//   applyPoison      green DoT on a hero (ticks like burn, bubbles over the head)
//   groundHazard     lingering fire / lava / poison / ice pool (damage + status while standing in it)
//   lobShot          arcing snowball / fireball / venom glob (or a meteor / icicle falling from the sky) onto a red
//                    landing circle; it only hurts where it lands when the circle fills
//   breathCone       frost / fire breath cone (optionally sweeping) with a hidden follow telegraph for CPU heroes
//   iceSpikes        row of ice spikes erupting along a line (visual; the caller deals the damage)
//   fireTrail        burning trail left by a dash (call add(x, y) while moving, close() at the end)
//   drawFlame        teardrop flame helper
// V3 (mire / sky / crystal): hazard kinds 'mud' (slow) + 'web' (slow), lob styles 'mud' | 'web' | 'shard' (falling
//   crystal), lightningStrike (circle -> sky bolt + shock stun), gasCloud (drifting poison cloud), crystalSpikes,
//   installWeather (mist + fireflies / drifting clouds + wind streaks / crystal sparkles; once per room, see enemy.js).
// Hazard effects carry `hazard = {x, y, r, kind}` (trails: `hazard = {points, r, kind}`) so CPU heroes may avoid them.
// Must NOT import enemy.js.
import { Q } from '../core/quality.js';
import { clamp, angleDiff } from '../core/math.js';
import { hitCircle, dealDamage, applyStatus } from './combat.js';
import { spawnEffect } from './entity.js';
import { drawShadow, glow, rgba } from '../core/render.js';
import { sfx, TAU } from './enemy_ai.js';
import { BIOMES } from '../data/biomes.js';
import { addEffect } from './effects.js';

/** Players actually damaged by `en` this step (dealDamage stamps lastHitBy / lastHitT). */
export function landed(w, en, hit) {
  const out = [];
  for (const p of hit) if (p.lastHitBy === en && p.lastHitT === w.time) out.push(p);
  return out;
}
/** True during night-like phases (night / blood moon / eclipse). Without a day/night system it is always "night". */
export function isNight(w) {
  const dn = w && w.daynight;
  if (!dn) return true;
  if (typeof dn.drains === 'function') return !!dn.drains();            // Night / Blood Moon / Eclipse
  if (typeof dn.isNight === 'function') return !!dn.isNight();
  return dn.phase === 'night' || dn.phase === 'bloodmoon' || dn.phase === 'eclipse';
}

export const SAND = ['#e0c48a', '#c9a46a', '#f0dcae'];
export const SNOW = ['#f4fbff', '#dceaf6', '#c8dced'];
const VENOM = '#9be04a';

// =================================================================== poison
/** Poison DoT (stacks by refreshing: max dps, max duration). Ticks every 0.5 s, ignores i-frames like burns. */
export function applyPoison(world, target, dps, dur, source) {
  if (!target || target.dead || target.downed || !(dps > 0)) return;
  addEffect(target, 'poison', source);   // ONE status system: POISON levels (game/effects.js) do the damage
  const P = target._poison;
  if (P && !P.done) { P.dps = Math.max(P.dps, dps); P.t = Math.max(P.t, dur); P.src = source || P.src; return; }
  const st = { dps, t: dur, acc: 0, tick: 0, src: source, done: false };
  target._poison = st;
  const end = (e) => { e.dead = true; st.done = true; if (target._poison === st) target._poison = null; };
  spawnEffect(world, { x: target.x, y: target.y, life: 600,
    update(e, w, dt) {
      if (target.dead || target._killed || target.downed || st.t <= 0 || w.over) { end(e); return; }
      e.x = target.x; e.y = target.y;
      st.t -= dt; st.acc += st.dps * dt; st.tick += dt;
      if (st.tick >= 0.5) {
        st.tick -= 0.5;
        const d = Math.floor(st.acc);
        if (d > 0) {
          st.acc -= d;
        }
      }
      if (Math.random() < dt * 7) w.particles.emit('magic', target.x + (Math.random() - 0.5) * 30, target.y - (target.height || 100) * (0.2 + Math.random() * 0.6), { n: 1, color: VENOM, speed: 0.3 });
    },
    top(e, ctx, w) {
      const hy = target.y - (target.height || 100) - 10, T = w.time;
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const k = (T * 0.9 + i / 3) % 1, x = target.x + (i - 1) * 12 + Math.sin(T * 3 + i) * 3, y = hy - k * 26;
        ctx.globalAlpha = (1 - k) * 0.85;
        ctx.fillStyle = '#b8f070'; ctx.strokeStyle = '#2a5010'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(x, y, 3 + k * 3, 0, TAU); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    } });
}

// =================================================================== drawing helpers
/** Teardrop flame standing at (x, y) (base), height h, half-width wd. Use with 'lighter'. */
export function drawFlame(ctx, x, y, h, wd, c1, c2, a = 1) {
  ctx.fillStyle = rgba(c1, 0.55 * a);
  ctx.beginPath(); ctx.moveTo(x - wd, y);
  ctx.quadraticCurveTo(x - wd * 0.95, y - h * 0.55, x, y - h);
  ctx.quadraticCurveTo(x + wd * 0.95, y - h * 0.55, x + wd, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(c2, 0.8 * a);
  const h2 = h * 0.58, w2 = wd * 0.5;
  ctx.beginPath(); ctx.moveTo(x - w2, y);
  ctx.quadraticCurveTo(x - w2 * 0.9, y - h2 * 0.55, x, y - h2);
  ctx.quadraticCurveTo(x + w2 * 0.9, y - h2 * 0.55, x + w2, y); ctx.closePath(); ctx.fill();
}
/** Wobbly blob path (organic puddle outline). */
function blob(ctx, x, y, R, seed, t) {
  ctx.beginPath();
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * TAU;
    const k = 1 + 0.05 * Math.sin(a * 3 + seed * 1.7) + 0.03 * Math.sin(a * 5 + seed + t * 1.6);
    const px = x + Math.cos(a) * R * k, py = y + Math.sin(a) * R * k;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
}

// =================================================================== ground hazards
const HAZ = {
  fire: { a: '#2a0c04', b: '#ff5a1a', c: '#ffc04a', light: '#ff7a2a', num: '#ffa04a', kind: 'fire', part: 'ember' },
  lava: { a: '#1a0603', b: '#e8380e', c: '#ffb02a', light: '#ff5a1a', num: '#ffa04a', kind: 'fire', part: 'ember' },
  poison: { a: '#14260a', b: '#5aa020', c: '#c8f070', light: '#9be04a', num: VENOM, kind: 'poison', part: 'magic' },
  ice: { a: '#20364a', b: '#7ac8ff', c: '#eaf8ff', light: '#9fe8ff', num: '#9fd8ff', kind: 'ice', part: 'frost' },
  mud: { a: '#140e06', b: '#4a3a1e', c: '#8a7048', light: null, num: '#c8a070', kind: 'phys', part: 'dust' },
  web: { a: '#1a1a24', b: '#cfd2e8', c: '#ffffff', light: '#dcd8ff', num: '#e8e8ff', kind: 'phys', part: 'magic' },
};
export const MUD = ['#5a4a2a', '#6e5a34', '#3e3220'];
export const CRYSTAL = ['#f0dcff', '#c08cff', '#8a6cff', '#bfefff'];
export const FEATHERS = ['#f6f0e4', '#e0d4c0', '#c8b49a'];
/**
 * Lingering ground pool. o {r, life, kind:'fire'|'lava'|'poison'|'ice', dps (damage per second, 0 = status only),
 *   tick=0.5, burn:{dps,dur}, chill, slow:{amt,dur}, poison:{dps,dur}, grow=0.22, light=true}
 */
export function groundHazard(world, owner, x, y, o) {
  const kind = HAZ[o.kind] ? o.kind : 'fire', S = HAZ[kind];
  const r = o.r || 100, life = o.life || 4, tick = o.tick || 0.5, grow = o.grow || 0.22;
  const per = o.dps > 0 ? (owner && owner.dmg ? owner.dmg(o.dps * tick) : Math.max(1, Math.round(o.dps * tick))) : 0;
  const hitT = new Map(), seed = Math.random() * 100;
  const fl = [];
  for (let i = 0; i < 7; i++) { const a = seed + i * 2.4, d = (0.25 + ((i * 37) % 10) / 14) * r * 0.8; fl.push(Math.cos(a) * d, Math.sin(a) * d, 0.7 + (i % 3) * 0.25); }
  const fade = (e) => Math.min(1, e.t / grow) * clamp((e.life - e.t) / 0.45, 0, 1);
  const eff = spawnEffect(world, { x, y, life,
    update(e, w, dt) {
      if (w.over && e.life - e.t > 0.5) e.life = e.t + 0.5;
      if (e.life - e.t < 0.4 || w.over) return;
      const R = r * Math.min(1, e.t / grow);
      for (const p of w.players) {
        if (p.dead || p.downed) continue;
        const dx = p.x - x, dy = p.y - y, rr = R + p.r * 0.5;
        if (dx * dx + dy * dy > rr * rr) continue;
        const last = hitT.get(p);
        if (last != null && w.time - last < tick) continue;
        hitT.set(p, w.time);
        const opts = { source: owner, kind: S.kind, aoe: true, crit: false, isDot: true, proc: true, noFx: true, silent: true, flash: 0.05, color: S.num };
        if (o.burn) opts.burn = o.burn;
        if (o.chill) opts.chill = o.chill;
        if (o.slow) opts.slow = o.slow;
        if (per > 0) dealDamage(w, p, per, opts); else applyStatus(p, opts);
        if (o.poison) applyPoison(w, p, o.poison.dps, o.poison.dur, owner);
      }
      if (Math.random() < dt * r * (kind === 'web' ? 0.012 : 0.06)) {
        const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * R;
        w.particles.emit(S.part, x + Math.cos(a) * d, y + Math.sin(a) * d - 4, kind === 'poison' || kind === 'web' ? { n: 1, color: S.c, speed: 0.3 }
          : kind === 'mud' ? { n: 1, colors: MUD, speed: 0.3 } : { n: 1 });
      }
    },
    ground(e, ctx, w) {
      const f = fade(e), R = r * Math.min(1, e.t / grow) * (0.96 + 0.04 * f), t = w.time;
      ctx.save();
      ctx.globalAlpha *= f;
      if (kind === 'web') { drawWeb(ctx, x, y, R, seed); ctx.restore(); return; }
      ctx.fillStyle = rgba(S.a, 0.5); blob(ctx, x, y, R * 1.08, seed, 0); ctx.fill();
      ctx.fillStyle = rgba(S.b, (kind === 'ice' ? 0.4 : 0.52) + 0.08 * Math.sin(t * 5 + seed)); blob(ctx, x, y, R * 0.9, seed + 1, t); ctx.fill();
      ctx.fillStyle = rgba(S.c, (kind === 'ice' ? 0.32 : 0.26) + 0.12 * Math.sin(t * 8 + seed)); blob(ctx, x, y, R * 0.52, seed + 2, t * 1.3); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = rgba(S.c, 0.6); blob(ctx, x, y, R * 0.94, seed + 1, t); ctx.stroke();
      ctx.restore();
    },
    top(e, ctx, w) {
      const f = fade(e), t = w.time, s = Math.min(1, e.t / grow);
      if (f <= 0.02) return;
      ctx.save();
      if (kind === 'fire' || kind === 'lava') {
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < fl.length; i += 3) {
          const fx = x + fl[i] * s, fy = y + fl[i + 1] * s, k = fl[i + 2];
          const h = (26 + 18 * Math.sin(t * 9 + i)) * k * f * (r / 100 + 0.3);
          drawFlame(ctx, fx, fy, h, h * 0.32, kind === 'lava' ? '#ff4a10' : '#ff6a1a', '#ffd25a', f);
        }
      } else if (kind === 'web') {
        // flat: nothing above the ground
      } else if (kind === 'poison' || kind === 'mud') {
        ctx.lineWidth = 2; ctx.strokeStyle = rgba(S.c, 0.8 * f); ctx.fillStyle = rgba(S.b, 0.35 * f);
        for (let i = 0; i < fl.length; i += 3) {
          const k = (t * 0.8 + fl[i + 2]) % 1, br = (3 + 9 * k) * (r / 110 + 0.4);
          ctx.globalAlpha = (1 - k);
          ctx.beginPath(); ctx.arc(x + fl[i] * s, y + fl[i + 1] * s - k * 6, br, 0, TAU); ctx.fill(); ctx.stroke();
        }
      } else {
        for (let i = 0; i < fl.length; i += 3) {
          const cx = x + fl[i] * s, cy = y + fl[i + 1] * s, h = 22 * fl[i + 2] * s * (r / 100 + 0.4);
          ctx.fillStyle = rgba('#eaf8ff', 0.85 * f); ctx.strokeStyle = rgba('#3a7ab0', 0.8 * f); ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(cx - h * 0.3, cy); ctx.lineTo(cx, cy - h); ctx.lineTo(cx + h * 0.3, cy); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      }
      ctx.restore();
    },
    lights(e, L) { if (o.light !== false && S.light) L.add(x, y - 10, r * 1.45, { color: S.light, intensity: (kind === 'poison' ? 0.35 : kind === 'web' ? 0.15 : 0.6) * fade(e), glow: 0.35, soft: 0.8 }); },
  });
  if (eff) eff.hazard = { x, y, r, kind };
  return eff;
}

// =================================================================== lobbed / falling shots
const LOB = {
  snow: { kind: 'ice', light: '#cfefff', trail: 'frost' },
  fire: { kind: 'fire', light: '#ff8a2a', trail: 'ember' },
  venom: { kind: 'poison', light: VENOM, trail: 'magic' },
  meteor: { kind: 'fire', light: '#ff7a2a', trail: 'fire' },
  icicle: { kind: 'ice', light: '#bfefff', trail: 'frost' },
  mud: { kind: 'phys', light: null, trail: 'dust' },
  web: { kind: 'phys', light: '#e8e8ff', trail: 'magic' },
  shard: { kind: 'phys', light: '#c08cff', trail: 'magic' },
};
function landFx(w, x, y, r, style) {
  if (style === 'snow' || style === 'icicle') {
    w.fx.ring(x, y, 16, r * 1.05, '#e8f8ff', 0.32, 9);
    w.particles.burst('ice', x, y - 12, style === 'icicle' ? 14 : 10, { r: r * 0.35 });
    w.particles.burst('smoke', x, y - 8, 5, { colors: SNOW, r: r * 0.45 });
    w.fx.light(x, y - 10, r * 1.3, '#cfefff', 0.25, 0.7);
    w.shake(style === 'icicle' ? 5 : 3, 0.15);
    sfx(w, 'ice', x, { vol: 0.45, pitch: style === 'icicle' ? 0.8 : 1.2 });
  } else if (style === 'mud') {
    w.fx.ring(x, y, 16, r, '#8a7048', 0.3, 9);
    w.particles.burst('blood_goo', x, y - 10, 12, { color: '#5a4628' });
    w.particles.burst('dust', x, y - 6, 8, { colors: MUD, r: r * 0.5 });
    w.fx.decal(x, y, r * 0.75, 'rgba(30,22,10,0.45)', 4);
    w.shake(4, 0.15);
    sfx(w, 'hit_heavy', x, { vol: 0.45, pitch: 0.55 });
  } else if (style === 'web') {
    w.fx.ring(x, y, 16, r, '#f0f0ff', 0.3, 6);
    w.particles.burst('magic', x, y - 10, 8, { colors: ['#ffffff', '#dcdcf0', '#c8c8e8'] });
    sfx(w, 'hit', x, { vol: 0.35, pitch: 1.5 });
  } else if (style === 'shard') {
    w.fx.ring(x, y, 16, r * 1.05, '#d8b8ff', 0.32, 9);
    w.particles.burst('ice', x, y - 12, 14, { colors: CRYSTAL, r: r * 0.35 });
    w.fx.light(x, y - 10, r * 1.4, '#c08cff', 0.3, 0.8);
    w.fx.decal(x, y, r * 0.6, 'rgba(30,14,46,0.4)', 4);
    w.shake(5, 0.15);
    sfx(w, 'ice', x, { vol: 0.5, pitch: 0.65 });
  } else if (style === 'venom') {
    w.fx.ring(x, y, 16, r, VENOM, 0.3, 8);
    w.particles.burst('blood_goo', x, y - 10, 12, { color: '#7ac03a' });
    w.particles.burst('magic', x, y - 10, 6, { color: VENOM });
    sfx(w, 'hit', x, { vol: 0.4, pitch: 0.55 });
  } else {
    const big = style === 'meteor';
    w.fx.burst(x, y - 14, r * (big ? 1.1 : 0.9), '#ff8a3a');
    w.particles.burst('fire', x, y - 10, big ? 12 : 8, { r: r * 0.4 });
    w.particles.burst('ember', x, y - 10, big ? 10 : 6, { r: r * 0.5 });
    if (big) w.particles.burst('debris', x, y, 8, { colors: ['#2a2024', '#4a3a38', '#ff7a2a'], r: r * 0.3 });
    w.fx.decal(x, y, r * 0.7, 'rgba(25,12,8,0.42)', 4);
    w.shake(big ? 6 : 4, 0.18);
    sfx(w, big ? 'explosion' : 'fire', x, { vol: big ? 0.5 : 0.45, pitch: big ? 0.8 : 1 });
  }
}
function drawLob(ctx, w, style, x, y, s, t, dir) {
  if (style === 'snow') {
    const R = 13 * s;
    glow(ctx, x, y, R * 2.2, '#cfefff', 0.35);
    ctx.fillStyle = '#f4fbff'; ctx.strokeStyle = '#5a7a98'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(140,180,215,0.55)';
    ctx.beginPath(); ctx.arc(x + R * 0.25, y + R * 0.25, R * 0.72, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x - R * 0.35, y - R * 0.35, R * 0.3, 0, TAU); ctx.fill();
  } else if (style === 'fire') {
    glow(ctx, x, y, 34 * s, '#ff7a2a', 0.9);
    ctx.fillStyle = '#ffb030'; ctx.beginPath(); ctx.arc(x, y, 10 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff4c0'; ctx.beginPath(); ctx.arc(x - 2 * s, y - 2 * s, 5 * s, 0, TAU); ctx.fill();
  } else if (style === 'venom') {
    glow(ctx, x, y, 26 * s, VENOM, 0.6);
    ctx.fillStyle = '#8ad04a'; ctx.strokeStyle = '#24440c'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(x, y, 11 * s, 9 * s, Math.sin(t * 9) * 0.4, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8ffc0'; ctx.beginPath(); ctx.arc(x - 3 * s, y - 3 * s, 3 * s, 0, TAU); ctx.fill();
  } else if (style === 'meteor') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,120,40,0.35)'; ctx.lineWidth = 34 * s;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dir * 70 * s, y - 150 * s); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,220,120,0.55)'; ctx.lineWidth = 12 * s;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dir * 46 * s, y - 100 * s); ctx.stroke();
    ctx.restore();
    glow(ctx, x, y, 60 * s, '#ff6a1a', 0.9);
    ctx.fillStyle = '#3a2626'; ctx.strokeStyle = '#120806'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, 17 * s, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ffb040'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x - 9 * s, y - 4 * s); ctx.lineTo(x - 1 * s, y + 2 * s); ctx.lineTo(x + 8 * s, y - 6 * s); ctx.stroke();
  } else if (style === 'mud') {
    ctx.fillStyle = '#5a4628'; ctx.strokeStyle = '#1e1408'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, y, 16 * s, 13 * s, Math.sin(t * 7) * 0.5, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8a7048'; ctx.beginPath(); ctx.arc(x - 5 * s, y - 4 * s, 5 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3e5a20'; ctx.beginPath(); ctx.arc(x + 6 * s, y + 3 * s, 3.5 * s, 0, TAU); ctx.fill();
  } else if (style === 'web') {
    glow(ctx, x, y, 26 * s, '#e8e8ff', 0.4);
    ctx.fillStyle = '#f4f4ff'; ctx.strokeStyle = '#4a4a5a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 11 * s, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) { const a = t * 6 + i * 1.57; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 20 * s, y + Math.sin(a) * 20 * s); ctx.stroke(); }
  } else if (style === 'shard') {
    glow(ctx, x, y - 10 * s, 34 * s, '#c08cff', 0.5);
    ctx.fillStyle = '#e6d0ff'; ctx.strokeStyle = '#4a2a7a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x, y + 26 * s); ctx.lineTo(x - 11 * s, y - 14 * s); ctx.lineTo(x, y - 38 * s); ctx.lineTo(x + 11 * s, y - 14 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(150,100,230,0.6)';
    ctx.beginPath(); ctx.moveTo(x, y + 26 * s); ctx.lineTo(x + 11 * s, y - 14 * s); ctx.lineTo(x, y - 38 * s); ctx.closePath(); ctx.fill();
  } else if (style === 'icicle') {
    glow(ctx, x, y - 10 * s, 30 * s, '#bfefff', 0.4);
    ctx.fillStyle = '#e4f8ff'; ctx.strokeStyle = '#3a78a8'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x, y + 24 * s); ctx.lineTo(x - 10 * s, y - 34 * s); ctx.lineTo(x + 10 * s, y - 34 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(140,200,240,0.6)';
    ctx.beginPath(); ctx.moveTo(x, y + 24 * s); ctx.lineTo(x + 2 * s, y - 34 * s); ctx.lineTo(x + 10 * s, y - 34 * s); ctx.closePath(); ctx.fill();
  }
}
/**
 * Arcing shot onto a red landing circle (or `sky: true` = falls from above). Hits once when the circle fills.
 * o {r, time (telegraph = flight), dmg, style:'snow'|'fire'|'venom'|'meteor'|'icicle', kind, chill, burn, stun, poison,
 *    knockback, hazard (groundHazard opts on landing), onLand(w,x,y,hit), fromX, fromY, fromZ, throwAt (s), peak, fall, size}
 * Returns the telegraph (tracked by the owner: cancelled if it dies).
 */
export function lobShot(world, owner, tx, ty, o) {
  const style = LOB[o.style] ? o.style : 'snow', L = LOB[style];
  const tel = owner.trackTel(world.fx.telegraphCircle(tx, ty, o.r, o.time, { onDone: (w) => {
    if (owner._killed) return;
    const ho = { team: 'enemy', knockback: o.knockback != null ? o.knockback : 110, kind: o.kind || L.kind };
    if (o.chill) ho.chill = o.chill;
    if (o.burn) ho.burn = o.burn;
    if (o.stun) ho.stun = o.stun;
    if (o.slow) ho.slow = o.slow;
    const hit = hitCircle(w, owner, tx, ty, o.r, owner.dmg(o.dmg), ho);
    if (o.poison) for (const p of landed(w, owner, hit)) applyPoison(w, p, o.poison.dps, o.poison.dur, owner);
    landFx(w, tx, ty, o.r, style);
    if (o.hazard) groundHazard(w, owner, tx, ty, o.hazard);
    if (o.onLand) o.onLand(w, tx, ty, hit);
  } }));
  const sky = !!o.sky, s = o.size || 1;
  const t0 = sky ? Math.max(0, o.time - (o.fall || 0.5)) : clamp(o.throwAt || 0, 0, Math.max(0, o.time - 0.3));
  const fx0 = o.fromX != null ? o.fromX : owner.x, fy0 = o.fromY != null ? o.fromY : owner.y;
  const fz0 = o.fromZ != null ? o.fromZ : (owner.drawH || 100) * 0.6;
  const peak = o.peak || Math.min(380, 150 + Math.hypot(tx - fx0, ty - fy0) * 0.35);
  const dir = tx >= (owner.x || 0) ? -1 : 1;
  const st = { on: false, px: tx, py: ty, h: 0 };
  spawnEffect(world, { x: tx, y: ty, life: o.time,
    update(e, w, dt) {
      if (tel.cancelled) { e.dead = true; return; }
      const k = (e.t - t0) / Math.max(0.05, o.time - t0);
      st.on = k >= 0;
      if (!st.on) return;
      if (sky) { const q = 1 - k * k; st.px = tx + dir * 220 * q; st.py = ty; st.h = 950 * q; }
      else { st.px = fx0 + (tx - fx0) * k; st.py = fy0 + (ty - fy0) * k; st.h = Math.sin(k * Math.PI) * peak + (1 - k) * fz0; }
      if (Math.random() < dt * 26) w.particles.emit(L.trail, st.px, st.py - st.h, style === 'venom' ? { n: 1, color: VENOM } : style === 'mud' ? { n: 1, colors: MUD }
        : style === 'web' ? { n: 1, color: '#ffffff' } : style === 'shard' ? { n: 1, colors: CRYSTAL } : { n: 1 });
    },
    ground(e, ctx) {
      if (!st.on) return;
      const q = clamp(1 - st.h / 700, 0.25, 1);
      drawShadow(ctx, st.px, st.py, 20 * s * q, 8 * s * q, 0.45 * q);
    },
    top(e, ctx, w) { if (st.on) drawLob(ctx, w, style, st.px, st.py - st.h, s, e.t, dir); },
    lights(e, L2) { if (st.on && L.light) L2.add(st.px, st.py - st.h, (style === 'meteor' ? 170 : 100) * s, { color: L.light, intensity: 0.6, glow: 0.6 }); },
  });
  return tel;
}

// =================================================================== breath cone
/**
 * Frost / fire breath. o {angle (start), sweep (rad over dur, 0 = static), arc (rad), r, dur, tick=0.3, dmg,
 *   style:'frost'|'fire', chill, burn:{dps,dur}, kb=40}. Each hero is hit at most once per tick.
 */
export function breathCone(world, owner, o) {
  const frost = o.style === 'frost';
  const C1 = frost ? '#bfefff' : '#ff6a1a', C2 = frost ? '#ffffff' : '#ffd25a', kind = frost ? 'ice' : 'fire';
  const hitT = new Map(), st = { a: o.angle };
  const hid = owner.trackTel(world.fx.telegraphCone(owner.x, owner.y, o.angle, o.arc, o.r, o.dur, { alpha: 0, light: false, follow: owner }));
  sfx(world, frost ? 'ice' : 'fire', owner.x, { vol: 0.85, pitch: 0.5 });
  const wedge = (ctx, R, a0, a1) => { ctx.beginPath(); ctx.moveTo(owner.x, owner.y); ctx.arc(owner.x, owner.y, R, a0, a1); ctx.closePath(); };
  return spawnEffect(world, { x: owner.x, y: owner.y, life: o.dur,
    update(e, w, dt) {
      if (owner._killed) { e.dead = true; hid.cancel(); return; }
      st.a = o.angle + (o.sweep || 0) * clamp(e.t / o.dur, 0, 1);
      hid.angle = st.a;
      e.x = owner.x; e.y = owner.y + 1;
      owner.aimAngle = st.a; owner.faceAngle(st.a);
      for (const p of w.players) {
        if (p.dead || p.downed) continue;
        const last = hitT.get(p);
        if (last != null && w.time - last < (o.tick || 0.3)) continue;
        const dx = p.x - owner.x, dy = p.y - owner.y, d = Math.hypot(dx, dy);
        if (d > o.r + p.r) continue;
        if (d > p.r + 10 && Math.abs(angleDiff(st.a, Math.atan2(dy, dx))) > o.arc / 2 + Math.atan2(p.r, Math.max(1, d))) continue;
        const ho = { source: owner, kind, knockback: o.kb != null ? o.kb : 40, from: owner, aoe: true };
        if (o.chill) ho.chill = o.chill;
        if (o.burn) ho.burn = o.burn;
        if (dealDamage(w, p, owner.dmg(o.dmg), ho) > 0) hitT.set(p, w.time);
      }
      const n = Math.random() < dt * 50 ? 2 : 0;
      for (let i = 0; i < n; i++) {
        const a = st.a + (Math.random() - 0.5) * o.arc, d = (0.15 + Math.random() * 0.85) * o.r;
        w.particles.emit(frost ? 'frost' : 'fire', owner.x + Math.cos(a) * d, owner.y + Math.sin(a) * d - 10 - Math.random() * 40, { n: 1 });
      }
      if (Math.random() < dt * 12) { const a = st.a + (Math.random() - 0.5) * o.arc, d = Math.random() * o.r; w.particles.emit(frost ? 'ice' : 'ember', owner.x + Math.cos(a) * d, owner.y + Math.sin(a) * d - 20, { n: 1 }); }
    },
    end() { hid.cancel(); },
    ground(e, ctx) {
      const f = Math.min(1, e.t / 0.12) * clamp((o.dur - e.t) / 0.2, 0, 1);
      ctx.save();
      ctx.fillStyle = rgba(frost ? '#9fd8ff' : '#ff5a1a', 0.2 * f);
      wedge(ctx, o.r, st.a - o.arc / 2, st.a + o.arc / 2); ctx.fill();
      ctx.restore();
    },
    top(e, ctx, w) {
      const f = Math.min(1, e.t / 0.12) * clamp((o.dur - e.t) / 0.2, 0, 1), fl = 1 + Math.sin(w.time * 40) * 0.04;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rgba(C1, 0.16 * f); wedge(ctx, o.r * fl, st.a - o.arc / 2, st.a + o.arc / 2); ctx.fill();
      ctx.fillStyle = rgba(C2, 0.13 * f); wedge(ctx, o.r * 0.62 * fl, st.a - o.arc * 0.3, st.a + o.arc * 0.3); ctx.fill();
      const mx = owner.x + owner.facing * owner.drawH * 0.2, my = owner.y - owner.drawH * 0.6;
      const gx = owner.x + Math.cos(st.a) * o.r * 0.45, gy = owner.y + Math.sin(st.a) * o.r * 0.45 - 30;
      ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(C1, 0.35 * f); ctx.lineWidth = 46;
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(gx, gy); ctx.stroke();
      ctx.strokeStyle = rgba(C2, 0.5 * f); ctx.lineWidth = 16;
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(gx, gy); ctx.stroke();
      ctx.restore();
      glow(ctx, mx, my, 70, C1, 0.8 * f);
    },
    lights(e, L) {
      for (let i = 1; i <= 3; i++) {
        const d = o.r * i / 3.6;
        L.add(owner.x + Math.cos(st.a) * d, owner.y + Math.sin(st.a) * d, 170 + i * 30, { color: C1, intensity: 0.55, glow: 0.5 });
      }
    },
  });
}

// =================================================================== ice spikes (visual)
const ICE_PAL = { fill: '#d8f4ff', stroke: '#2a5a80', shade: 'rgba(120,190,235,0.75)', light: '#9fe8ff', crack: '#1a2a3a', part: 'ice', colors: null };
export const CRYSTAL_PAL = { fill: '#ead6ff', stroke: '#4a2a7a', shade: 'rgba(150,100,230,0.75)', light: '#c08cff', crack: '#1e1030', part: 'ice', colors: CRYSTAL };
/** Crystal spikes (ice spikes in the violet crystal palette). */
export function crystalSpikes(world, x, y, a, len, wd) { return iceSpikes(world, x, y, a, len, wd, CRYSTAL_PAL); }
/** Ice spikes bursting out of the ground from (x, y) along angle a for len px, row width wd (pal: colour set). */
export function iceSpikes(world, x, y, a, len, wd, pal = ICE_PAL) {
  const n = Math.max(4, Math.round(len / 44)), sp = [];
  for (let i = 0; i < n; i++) sp.push(((i + 0.6) / n) * len, (i % 2 ? 1 : -1) * wd * (0.12 + ((i * 7) % 5) / 18), 0.75 + ((i * 13) % 7) / 14);
  const ca = Math.cos(a), sa = Math.sin(a), life = 1.5;
  const eff = spawnEffect(world, { x: x + ca * len / 2, y: y + sa * len / 2, life,
    ground(e, ctx) {
      const f = clamp((life - e.t) / 0.4, 0, 1);
      ctx.save(); ctx.globalAlpha *= 0.55 * f;
      ctx.strokeStyle = pal.crack; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let i = 1; i <= 8; i++) { const d = len * i / 8, j = (i % 2 ? 1 : -1) * 8; ctx.lineTo(x + ca * d - sa * j, y + sa * d + ca * j); }
      ctx.stroke(); ctx.restore();
    },
    render(e, ctx) {
      for (let i = 0; i < sp.length; i += 3) {
        const d = sp[i], born = (d / len) * 0.22, k = clamp((e.t - born) / 0.08, 0, 1);
        if (k <= 0) continue;
        const out = clamp((life - e.t) / 0.35, 0, 1), h = 70 * sp[i + 2] * k * (0.4 + 0.6 * out) * (wd / 74);
        const bx = x + ca * d - sa * sp[i + 1], by = y + sa * d + ca * sp[i + 1], hw = h * 0.28;
        ctx.globalAlpha = out;
        ctx.fillStyle = pal.fill; ctx.strokeStyle = pal.stroke; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(bx - hw, by); ctx.lineTo(bx - hw * 0.2, by - h); ctx.lineTo(bx + hw, by); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = pal.shade;
        ctx.beginPath(); ctx.moveTo(bx - hw * 0.2, by - h); ctx.lineTo(bx + hw, by); ctx.lineTo(bx + hw * 0.15, by); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
      }
    },
    lights(e, L) { L.add(x + ca * len / 2, y + sa * len / 2, len * 0.6, { color: pal.light, intensity: 0.35 * clamp((life - e.t) / 0.4, 0, 1), glow: 0.3 }); },
    end(e, w) { for (let i = 0; i < sp.length; i += 6) w.particles.burst(pal.part, x + ca * sp[i], y + sa * sp[i] - 20, 3, pal.colors ? { r: 10, colors: pal.colors } : { r: 10 }); },
  });
  return eff;
}

// =================================================================== fire trail
/** Burning trail: returns {add(x, y), close()}. o {dps, life, r=30}. Damages heroes touching it (every 0.5 s). */
export function fireTrail(world, owner, o) {
  const pts = [], life = o.life || 3, R = o.r || 30;
  const per = owner && owner.dmg ? owner.dmg((o.dps || 6) * 0.5) : Math.round((o.dps || 6) * 0.5);
  const hitT = new Map();
  let closed = false;
  const eff = spawnEffect(world, { x: owner.x, y: owner.y, life: 60,
    update(e, w, dt) {
      while (pts.length && w.time - pts[0].t > life) pts.shift();
      if (closed && !pts.length) { e.dead = true; return; }
      if (w.over) return;
      for (const p of w.players) {
        if (p.dead || p.downed) continue;
        const last = hitT.get(p);
        if (last != null && w.time - last < 0.5) continue;
        for (const q of pts) {
          if (w.time - q.t > life - 0.3) continue;
          const dx = p.x - q.x, dy = p.y - q.y, rr = R + p.r * 0.6;
          if (dx * dx + dy * dy > rr * rr) continue;
          hitT.set(p, w.time);
          dealDamage(w, p, per, { source: owner, kind: 'fire', aoe: true, crit: false, isDot: true, proc: true, noFx: true, silent: true, flash: 0.05, color: '#ffa04a', burn: { dps: 3, dur: 1.5 } });
          break;
        }
      }
      if (pts.length && Math.random() < dt * pts.length * 1.5) { const q = pts[(Math.random() * pts.length) | 0]; w.particles.emit('ember', q.x, q.y - 6, { n: 1 }); }
    },
    ground(e, ctx, w) {
      if (pts.length < 1) return;
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], f = clamp((life - (w.time - b.t)) / 0.6, 0, 1);
        ctx.strokeStyle = rgba('#1e0a04', 0.45 * f); ctx.lineWidth = R * 2;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.strokeStyle = rgba('#ff5a1a', 0.4 * f); ctx.lineWidth = R * 1.1;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      ctx.restore();
    },
    top(e, ctx, w) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < pts.length; i++) {
        const q = pts[i], f = clamp((life - (w.time - q.t)) / 0.6, 0, 1) * Math.min(1, (w.time - q.t) / 0.1);
        const h = (24 + 14 * Math.sin(w.time * 10 + i * 1.7)) * f;
        drawFlame(ctx, q.x + Math.sin(i * 2.1) * 8, q.y, h, h * 0.34, '#ff6a1a', '#ffd25a', f);
      }
      ctx.restore();
    },
    lights(e, L, w) {
      for (let i = 0; i < pts.length; i += 3) L.add(pts[i].x, pts[i].y - 10, 120, { color: '#ff7a2a', intensity: 0.5, glow: 0.3, soft: 0.8 });
    },
  });
  if (eff) eff.hazard = { points: pts, r: R, kind: 'fire' };
  return {
    add(x, y) { if (!closed) pts.push({ x, y, t: world.time }); },
    close() { closed = true; },
  };
}

/** Sand / snow particle bursts (shared by the V2 AI and boss kits). */
export function sandBurst(w, x, y, n, r) {
  w.particles.burst('dust', x, y, n, { colors: SAND, r });
  w.particles.burst('debris', x, y, Math.ceil(n * 0.6), { colors: ['#c9a46a', '#a8844e', '#e8d0a0'], r: r * 0.5 });
}
export function snowBurst(w, x, y, n, r) {
  w.particles.burst('smoke', x, y, n, { colors: SNOW, r });
  w.particles.burst('ice', x, y, Math.ceil(n * 0.6), { r: r * 0.5 });
}

// =================================================================== V3: webs, lightning, swamp gas, weather
/** Spider-web disc on the ground (spokes + rings). */
function drawWeb(ctx, x, y, R, seed) {
  ctx.fillStyle = 'rgba(200,200,225,0.13)';
  ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.62, 0, 0, TAU); ctx.fill();
  ctx.lineWidth = 2.2; ctx.strokeStyle = 'rgba(240,240,255,0.7)';
  const n = 9;
  ctx.beginPath();
  for (let i = 0; i < n; i++) { const a = seed + (i / n) * TAU; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R * 0.62); }
  for (const k of [0.3, 0.58, 0.86]) {
    for (let i = 0; i <= n; i++) {
      const a = seed + (i / n) * TAU, kk = k * (1 + 0.06 * Math.sin(i * 2.7 + seed)), px = x + Math.cos(a) * R * kk, py = y + Math.sin(a) * R * 0.62 * kk;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
  }
  ctx.stroke();
}

/**
 * Lightning strike: a crackling circle on the ground, then a bolt from the sky (hits once, shock stun).
 * o {r, time, dmg, stun=0.3, color='#bfe8ff', kb=90}. Returns the telegraph (tracked by the owner).
 */
export function lightningStrike(world, owner, x, y, o) {
  const color = o.color || '#bfe8ff';
  const tel = owner.trackTel(world.fx.telegraphCircle(x, y, o.r, o.time, { onDone: (w) => {
    if (owner._killed) return;
    hitCircle(w, owner, x, y, o.r, owner.dmg(o.dmg), { team: 'enemy', kind: 'lightning', stun: o.stun != null ? o.stun : 0.3, knockback: o.kb != null ? o.kb : 90 });
    const sx = x + (Math.random() - 0.5) * 160;
    w.fx.lightning(sx, y - 1000, x, y - 8, color, 0.3);
    w.fx.lightning(sx + 40, y - 900, x + (Math.random() - 0.5) * 30, y - 4, '#ffffff', 0.22);
    w.fx.ring(x, y, 12, o.r * 1.1, color, 0.3, 8);
    w.fx.light(x, y - 40, o.r * 2.6, color, 0.35, 1);
    w.fx.decal(x, y, o.r * 0.55, 'rgba(20,24,40,0.45)', 3);
    w.particles.burst('spark', x, y - 10, 14, { colors: ['#ffffff', color, '#fff6b0'] });
    w.shake(5, 0.15);
    sfx(w, 'thunder', x, { vol: 0.5, pitch: 1.3 + Math.random() * 0.3 });
  } }));
  spawnEffect(world, { x, y, life: o.time,
    update(e, w, dt) {
      if (tel.cancelled) { e.dead = true; return; }
      if (Math.random() < dt * (6 + 22 * (e.t / o.time))) {
        const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * o.r;
        w.particles.emit('spark', x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6 - 4, { n: 1, colors: [color, '#ffffff'], speed: 0.35 });
      }
    },
    lights(e, L) { L.add(x, y - 10, o.r * 1.3, { color, intensity: 0.2 + 0.4 * (e.t / o.time), glow: 0.3 }); },
  });
  return tel;
}

/**
 * Drifting poison gas cloud (Toad King phase 2). Wanders slowly toward heroes; heroes inside take poison damage.
 * o {r, speed, dmg (per tick), tick=0.6, poison:{dps,dur}, life=9999}. Tagged as a hazard (CPU heroes avoid it).
 */
export function gasCloud(world, owner, x, y, o) {
  const st = { vx: 0, vy: 0, tx: x, ty: y, re: 0, fade: 0, out: false, seed: Math.random() * 100 };
  const R = o.r || 140, hitT = new Map(), tick = o.tick || 0.6;
  const per = owner && owner.dmg ? owner.dmg(o.dmg || 5) : (o.dmg || 5);
  const haz = { x, y, r: R, kind: 'poison' };
  const eff = spawnEffect(world, { x, y, life: o.life || 9999,
    update(e, w, dt) {
      if (owner._killed || w.over) {
        if (!st.out) { st.out = true; e.life = e.t + 1; }
        st.fade = Math.max(0, st.fade - dt);
        return;
      }
      st.fade = Math.min(1, st.fade + dt / 1.2);
      st.re -= dt;
      if (st.re <= 0) {
        st.re = 2.5 + Math.random() * 2;
        const ps = w.alivePlayers(), b = w.arena.bounds;
        if (ps.length && Math.random() < 0.6) { const p = ps[(Math.random() * ps.length) | 0]; st.tx = p.x + (Math.random() - 0.5) * 300; st.ty = p.y + (Math.random() - 0.5) * 200; }
        else { st.tx = b.x + (0.12 + Math.random() * 0.76) * b.w; st.ty = b.y + (0.15 + Math.random() * 0.7) * b.h; }
      }
      const dx = st.tx - e.x, dy = st.ty - e.y, d = Math.hypot(dx, dy) || 1, sp = o.speed || 60;
      st.vx += (dx / d) * sp * dt * 1.5; st.vy += (dy / d) * sp * dt * 1.5;
      const v = Math.hypot(st.vx, st.vy);
      if (v > sp) { st.vx *= sp / v; st.vy *= sp / v; }
      e.x += st.vx * dt; e.y += st.vy * dt;
      const b = w.arena.bounds;
      e.x = clamp(e.x, b.x + R * 0.5, b.x + b.w - R * 0.5); e.y = clamp(e.y, b.y + R * 0.3, b.y + b.h - R * 0.3);
      haz.x = e.x; haz.y = e.y;
      if (st.fade < 0.75) return;                                   // fades in before it can hurt
      for (const p of w.players) {
        if (p.dead || p.downed) continue;
        const px = p.x - e.x, py = (p.y - e.y) / 0.7;
        if (px * px + py * py > (R + p.r * 0.5) * (R + p.r * 0.5)) continue;
        const last = hitT.get(p);
        if (last != null && w.time - last < tick) continue;
        hitT.set(p, w.time);
        dealDamage(w, p, per, { source: owner, kind: 'poison', aoe: true, crit: false, isDot: true, proc: true, noFx: true, silent: true, flash: 0.05, color: VENOM });
        if (o.poison) applyPoison(w, p, o.poison.dps, o.poison.dur, owner);
      }
      if (Math.random() < dt * 8) { const a = Math.random() * TAU, dd = Math.sqrt(Math.random()) * R; w.particles.emit('magic', e.x + Math.cos(a) * dd, e.y + Math.sin(a) * dd * 0.7 - 20, { n: 1, color: '#d8f070', speed: 0.25 }); }
    },
    ground(e, ctx, w) {
      const f = st.fade;
      if (f <= 0.01) return;
      ctx.save();
      ctx.fillStyle = rgba('#4a6a10', 0.22 * f);
      ctx.beginPath(); ctx.ellipse(e.x, e.y, R, R * 0.7, 0, 0, TAU); ctx.fill();
      ctx.setLineDash([14, 12]); ctx.lineDashOffset = -w.time * 20;
      ctx.lineWidth = 3; ctx.strokeStyle = rgba('#c8f070', 0.55 * f);
      ctx.beginPath(); ctx.ellipse(e.x, e.y, R, R * 0.7, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    },
    top(e, ctx, w) {
      const f = st.fade;
      if (f <= 0.01) return;
      ctx.save();
      for (let i = 0; i < 7; i++) {
        const a = st.seed + i * 0.9 + w.time * 0.25 * (i % 2 ? 1 : -1), k = 0.35 + ((i * 37) % 10) / 16;
        const cx = e.x + Math.cos(a) * R * 0.45 * k, cy = e.y - 50 - i * 9 + Math.sin(a * 1.3) * R * 0.18;
        const rr = R * (0.42 + 0.12 * Math.sin(w.time * 1.4 + i));
        const g = ctx.createRadialGradient(cx, cy, rr * 0.1, cx, cy, rr);
        g.addColorStop(0, rgba('#d8f070', 0.3 * f)); g.addColorStop(1, rgba('#8ab030', 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(cx, cy, rr, rr * 0.75, 0, 0, TAU); ctx.fill();
      }
      ctx.restore();
    },
    lights(e, L) { L.add(e.x, e.y - 40, R * 1.5, { color: '#b8e040', intensity: 0.3 * st.fade, glow: 0.3, soft: 0.8 }); },
  });
  if (eff) eff.hazard = haz;
  return eff;
}

// ------------------------------------------------------------------- biome weather (V3 biomes)
/** Soft radial-gradient ellipse (fog / cloud puff). */
function softBlob(ctx, x, y, rx, ry, color, a) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
  g.addColorStop(0, rgba(color, a)); g.addColorStop(0.55, rgba(color, a * 0.55)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill();
  ctx.restore();
}
const WX = {
  mist: { motes: ['#e8ff8a', '#c8f070', '#fff6a0'], fog: '#b8d0b0' },
  clouds: { cloud: '#f4f8ff' },
  sparkle: { colors: CRYSTAL },
};
/**
 * Cosmetic weather for BIOMES[b].weather 'mist' (low swamp fog + fireflies), 'clouds' (drifting cloud banks + wind
 * streaks) and 'sparkle' (crystal glints + drifting motes). Installed once per room (enemy.js calls it when the
 * first monster spawns); world.js keeps handling 'snow' | 'sand' | 'embers'.
 */
export function installWeather(world) {
  if (!world || world._wxV3) return null;
  world._wxV3 = true;
  const B = BIOMES[world.biomeId], kind = B && B.weather;
  if (!WX[kind] || !world.camera || !world.camera.viewRect) return null;
  const banks = [];
  for (let i = 0; i < 9; i++) banks.push({ u: Math.random(), v: Math.random(), s: 0.6 + Math.random() * 0.8, sp: 0.6 + Math.random() * 0.8 });
  return spawnEffect(world, { x: 0, y: 0, life: 1e9, sortBias: 1e7,
    update(e, w, dt) {
      const v = w.camera.viewRect(0), P = w.particles;
      e.x = v.x + v.w / 2; e.y = v.y + v.h;
      if (!Q.weather) return;   // Options > Graphics > Weather
      if (kind === 'mist') {
        if (Math.random() < dt * 5) P.emit('mote', v.x + Math.random() * v.w, v.y + v.h * (0.2 + Math.random() * 0.75), { n: 1, colors: WX.mist.motes, life: 1.4 });
        if (Math.random() < dt * 1.2) P.emit('frost', v.x + Math.random() * v.w, v.y + v.h * (0.3 + Math.random() * 0.7), { n: 1, colors: ['#c8e0c0', '#a8c8a0'], size: 2.4, life: 2.2, speed: 0.3, add: false });
      } else if (kind === 'clouds') {
        if (Math.random() < dt * 2.5) P.emit('confetti', v.x + Math.random() * v.w, v.y + Math.random() * v.h * 0.6, { n: 1, colors: FEATHERS, rain: true, vx: 120, size: 0.6 });
      } else if (kind === 'sparkle') {
        if (Math.random() < dt * 7) P.emit('magic', v.x + Math.random() * v.w, v.y + Math.random() * v.h, { n: 1, colors: CRYSTAL, speed: 0.1, size: 0.7 });
        if (Math.random() < dt * 3) P.emit('mote', v.x + Math.random() * v.w, v.y + Math.random() * v.h, { n: 1, colors: ['#d8b8ff', '#a8e8ff'], life: 1.3 });
      }
    },
    ground(e, ctx, w) {
      if (kind !== 'mist' || !Q.weather) return;
      const v = w.camera.viewRect(200), T = w.time;
      ctx.save();
      for (const b of banks) {
        const x = v.x + (((b.u + T * 0.012 * b.sp) % 1.3) - 0.15) * v.w, y = v.y + b.v * v.h, R = 260 * b.s;
        softBlob(ctx, x, y, R * 1.6, R * 0.55, WX.mist.fog, 0.2);
      }
      ctx.restore();
    },
    render(e, ctx, w) {
      const v = w.camera.viewRect(300), T = w.time;
      ctx.save();
      if (kind === 'clouds') {
        for (let i = 0; i < banks.length; i += 3) {                     // a few big cloud banks drifting past
          const b = banks[i];
          const x = v.x + (((b.u + T * 0.02 * b.sp) % 1.4) - 0.2) * v.w, y = v.y + (0.1 + b.v * 0.85) * v.h, R = 210 * b.s;
          for (let k = 0; k < 4; k++) {
            const cx = x + (k - 1.5) * R * 0.55, cy = y + Math.sin(k * 2.1 + b.u * 9) * R * 0.12, rr = R * (0.5 + 0.18 * ((k * 7) % 3));
            softBlob(ctx, cx, cy, rr, rr * 0.6, WX.clouds.cloud, 0.16);
          }
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.32)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';   // wind streaks
        ctx.beginPath();
        for (let i = 0; i < 26; i++) {
          if (Math.sin(T * 0.7 + i * 1.7) < 0.1) continue;            // gusts come and go
          const sx = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1), sy = Math.abs((Math.sin(i * 78.233) * 12345.678) % 1), sp = 0.7 + ((i * 0.618) % 1);
          const k = (sx + T * 0.45 * sp) % 1, x = v.x + k * v.w, y = v.y + sy * v.h + Math.sin(T * 2 + i) * 8, L = 60 + 70 * sp;
          ctx.moveTo(x, y); ctx.quadraticCurveTo(x - L * 0.5, y - 6, x - L, y + 3);
        }
        ctx.stroke();
      } else if (kind === 'mist') {
        for (let i = 0; i < banks.length; i += 2) {
          const b = banks[i], x = v.x + (((b.v + T * 0.008 * b.sp) % 1.3) - 0.15) * v.w, y = v.y + (0.25 + b.u * 0.75) * v.h, R = 200 * b.s;
          softBlob(ctx, x, y - 40, R * 1.8, R * 0.4, WX.mist.fog, 0.1);
        }
      }
      ctx.restore();
    },
  });
}
