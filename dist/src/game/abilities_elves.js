// V10 elf archmages (designs #7 / #10 of assets/src/invoker_v10, met in Explore story Volume I, Chapter 3 "The Gloomfang
// Pact", beat c3_lumi). Same contract as abilities_v10.js ({ cast(world, player, aim) } on the strike frame), merged into
// ABILITIES in abilities.js. Numbers live in HEROES.sumi / HEROES.solenne .stats (data/heroes.js); damage goes through
// combat.js (M.ATK / level / gear / skStats upgrades). Written from the party's point of view (world.enemies /
// world.players), so Bot Battle's runAs makes it work for red-team heroes too.
// Sumi (Mage, "Ink Calligraphy Sage"):
//   sumi_basic   Ink Stroke                  a flick of the giant brush throws a black-ink crescent (InkStroke projectile,
//                                            slight `homing`; flies at chest height, muzzle.y 0.55, so what you see is what hits)
//                                            -> dmg, and stains the foe with Ink (trait: +1 stack, max trait.stacks, trait.keep s).
//   sumi_skill   Seal Glyph                  he writes a glowing glyph on the ground at the aim point (<= reach); after
//                                            `delay` s (the writing) it detonates: hitCircle r, dmg (isSkill) + STUN `stun` s
//                                            (applyStatus: ccResist shortens it). The blast washes the Ink off the foes hit.
//   sumi_ult     Thousand-Character Scroll   a giant GLOWING scroll unrolls flat on the ground (len x width band centred on
//                                            the aim point, <= reach) in `unroll` s; `count` luminous characters are written
//                                            onto it over `dur` s (every 3rd under a live foe on the scroll), each glows for
//                                            `fall` s, then bursts upward: hitCircle hitR, dmg (isUlt) on foes ON the scroll
//                                            only; after the last burst a red seal stamps the scroll: sealDmg to every foe on it.
//   Trait Ink Mark lives in combat.js (inkMul): his skill / ult hits deal +per per Ink stack on the target.
// Solenne (Acolyte, "Sun-Sigil Scholar"):
//   solenne_basic  Sun-Sigil Bolt   a small spinning sun disc (SunBolt, slight homing) -> dmg.
//   solenne_skill  Sunwell Circle   a sun circle opens under her (r): allies inside heal `heal` x powerCurve, +`sanity`
//                                   courage and a sun ward (player.shield + `ward`, removed after wardDur); foes inside take
//                                   dmg and are pushed out by a little tide (knockback).
//   solenne_ult    Solar Tide       a sun rises over her and a tide ring rolls out to r in `wave` s: each foe the wave front
//                                   reaches takes dmg (isUlt), knockback outward and a slow; every ally in r heals `heal`
//                                   x powerCurve and gets Noon Blessing +`buff` damage for buffDur s; the sun stays `dur` s
//                                   (counts as light) healing allies inside `hps` x powerCurve per second.
//   Trait Noon Blessing: every ally she heals (herself too) deals +trait.buff damage for trait.keep s (combat.js noonMul).
import { spawnEffect } from './entity.js';
import { hitCircle, applyStatus, heal, powerCurve } from './combat.js';
import { rng, easeOutCubic } from '../core/math.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { TN } from './kit_tune.js';

const TAU = Math.PI * 2;
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out));
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
function clampReach(p, aim, reach) {
  let ax = aim.x, ay = aim.y;
  const dx = ax - p.x, dy = ay - p.y, d = Math.hypot(dx, dy);
  if (d > reach) { ax = p.x + dx / d * reach; ay = p.y + dy / d * reach; }
  return [ax, ay];
}

// ================================================================== Sumi: Ink Mark (trait) helpers
/** +1 Ink stack on t (max trait.max, refreshed to trait.keep s). Returns the new stack count. */
export function addInk(world, t, p) {
  const tr = p.hero.trait || {};
  if (!t || gone(t) || t._killed) return 0;
  const st = t._ink && t._ink.until > world.time ? t._ink : (t._ink = { n: 0, until: 0 });
  st.n = Math.min(tr.stacks || 3, st.n + 1); st.until = world.time + (tr.keep || 5);
  return st.n;
}
/** Ink stacks currently on t. */
export function inkStacks(world, t) { const st = t && t._ink; return st && st.until > world.time ? st.n : 0; }
/** Wash the Ink off t (the Seal Glyph blast). */
export function washInk(t) { if (t) t._ink = null; }

// ------------------------------------------------------------------ ink glyphs (original rune shapes, unit coords -1..1)
const GLYPHS = [
  [[[-0.7, -0.6], [0.7, -0.6]], [[0, -0.9], [0, 0.9]], [[-0.6, 0.1], [-0.2, 0.5]], [[0.6, 0.1], [0.2, 0.5]], [[-0.8, 0.85], [0.8, 0.85]]],
  [[[-0.6, -0.8], [-0.6, 0.8]], [[-0.6, -0.8], [0.6, -0.5], [0.1, 0]], [[0.1, 0], [0.7, 0.8]], [[-0.9, 0.2], [0.9, 0.1]]],
  [[[-0.8, -0.3], [0.8, -0.3]], [[0.3, -0.9], [-0.5, 0.9]], [[-0.1, 0.1], [0.7, 0.8]], [[-0.5, -0.8], [-0.2, -0.5]]],
  [[[-0.6, -0.7], [0.6, -0.75], [0.7, 0.6], [-0.7, 0.7], [-0.6, -0.7]], [[-0.3, -0.3], [0.35, 0.35]], [[0.1, -0.45], [0.42, -0.12]]],
  [[[0, -0.9], [-0.3, -0.2], [0.4, 0], [-0.1, 0.9]], [[-0.8, -0.4], [-0.4, -0.4]], [[0.5, 0.5], [0.85, 0.5]]],
];
/** One brush glyph at (x, y), size s; u = 0..1 how much is written; flat = ground (squashed y). */
function drawGlyph(ctx, G, x, y, s, u, F, a, flat = 1, lw = 1) {
  if (a <= 0.01) return;
  const n = G.length, upTo = u * n;
  const pt = (q) => [x + q[0] * s, y + q[1] * s * flat];
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const pass of [0, 1, 2]) {   // 0 glow, 1 ink, 2 bright edge
    if (pass !== 1) ctx.globalCompositeOperation = 'lighter'; else ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = pass === 0 ? rgba(F.alt, 0.3 * a) : pass === 1 ? rgba(F.ink, 0.95 * a) : rgba(F.core, 0.45 * a);
    ctx.lineWidth = (pass === 0 ? 18 : pass === 1 ? 13 : 2.5) * lw * (s / 60);
    for (let i = 0; i < n && i < upTo; i++) {
      const f = Math.min(1, upTo - i), L = G[i];
      ctx.beginPath();
      const p0 = pt(L[0]); ctx.moveTo(p0[0], p0[1]);
      const segs = L.length - 1, want = f * segs;
      for (let j = 1; j <= segs && j - 1 < want; j++) {
        const k = Math.min(1, want - (j - 1)), A = L[j - 1], B = L[j];
        const q = pt([A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k]); ctx.lineTo(q[0], q[1]);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Ink Stroke: a black-ink crescent with a teal glowing edge and dripping droplets. */
class InkStroke extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, F = this.fxp, a = Math.atan2(this.vy, this.vx), T = this.age * 18 + this.seed;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    this._trail((tx, ty, k, i) => { ctx.fillStyle = rgba(F.alt, 0.32 * k); ctx.beginPath(); ctx.arc(tx, ty + (1 - k) * 6 + Math.sin(T + i) * 2, 7 * k + 1.5, 0, TAU); ctx.fill(); });
    glow(ctx, x, y, 48, F.main, 0.55);
    ctx.globalCompositeOperation = 'source-over';
    ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = rgba(F.ink, 0.95);
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.quadraticCurveTo(-2, -22, -20, -15); ctx.quadraticCurveTo(-4, -8, -6, 0); ctx.quadraticCurveTo(-4, 8, -20, 15); ctx.quadraticCurveTo(-2, 22, 14, 0); ctx.fill();
    ctx.strokeStyle = rgba(F.main, 0.95); ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = rgba(F.ink, 0.9);
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(-18 - i * 9, Math.sin(T + i * 2) * 6, 3.4 - i * 0.8, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
}
/** Ink splash on the ground (dark puddle + droplets), fading. */
function inkSplash(world, x, y, r, F, life = 0.9) {
  const drops = Array.from({ length: 9 }, () => [rng.range(-1, 1) * r, rng.range(-1, 1) * r * 0.45, 4 + rng.next() * r * 0.12]);
  spawnEffect(world, { x, y, life, ground(e, ctx) {
    const k = e.t / life, a = k < 0.2 ? 1 : 1 - (k - 0.2) / 0.8;
    ctx.save(); ctx.fillStyle = rgba(F.ink, 0.55 * a);
    ctx.beginPath(); ctx.ellipse(x, y, r * 0.55, r * 0.25, 0, 0, TAU); ctx.fill();
    for (const [dx, dy, s] of drops) { ctx.beginPath(); ctx.arc(x + dx, y + dy, s, 0, TAU); ctx.fill(); }
    ctx.restore();
  } });
  world.particles.burst('smoke', x, y - 12, 6, { r: r * 0.4, colors: [F.ink, '#1d2a30', '#0e1418'] });
  world.particles.burst('spark', x, y - 16, 6, { colors: ['#ffffff', F.main, F.alt], speed: 1 });
}

export const ABILITIES_ELVES = {
  sumi_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, n = p.stats.projectiles || 1, fan = (n - 1) * TN('sumi', 'basic', 'fanDeg') * Math.PI / 180;
    for (let i = 0; i < n; i++) {
      const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * fan : 0), m = handPos(p, a);
      const pr = new InkStroke({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, speed: b.speed, dmg: b.dmg, pierce: 0,
        kind: 'dark', life: b.range / b.speed, radius: TN('sumi', 'basic', 'projR'), glow: 90, color: F.main, homing: b.homing || 0, homingRange: b.range,
        onHit(w, t, q) {
          impactFx(w, q.x, q.y - q.z, F.main, 0.8);
          w.particles.burst('spark', q.x, q.y - q.z, 5, { colors: ['#ffffff', F.main, F.alt], speed: 0.9 });
          if (t && !gone(t)) {
            const was = inkStacks(w, t), nn = addInk(w, t, p);
            if (nn >= ((p.hero.trait && p.hero.trait.stacks) || 3) && was < nn) floatLabel(w, t, 'INK x' + nn, F.alt);   // only once the stacks are full
          }
        } });
      pr.fxp = F;
      world.add(pr);
    }
    const m = handPos(p, aim.angle);
    muzzleFx(world, m.x, m.y - m.z, aim.angle, F.main, 0.6);
    sfx(world, 'swing', p.x, { vol: 0.35, pitch: 1.5 + Math.random() * 0.2 });
  } },
  sumi_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, h = p.height || 108;
    const [ax, ay] = clampReach(p, aim, b.reach), G = GLYPHS[(rng.next() * GLYPHS.length) | 0];
    const life = b.delay + 0.9;
    p.casting = Math.max(p.casting || 0, TN('sumi', 'skill', 'castLock'));
    p.poseF = 3; p.poseT = 0.45;
    shout(p, 'glyph', 0.55, 1.5);
    world.particles.burst('spark', p.x, p.y - h * 0.8, 6, { colors: ['#ffffff', F.alt, F.main], speed: 0.8 });
    sfx(world, 'curse', ax, { pitch: 1.6, vol: 0.35 });
    return spawnEffect(world, { x: ax, y: ay, life, topLayer: true, data: { fired: false, hit: [] }, update(e, w) {
      const d = e.data;
      if (!d.fired && e.t >= b.delay) {
        d.fired = true;
        const hs = hitCircle(w, p, ax, ay, b.r, b.dmg, { isSkill: true, kind: 'dark', color: F.main, flash: 0.12, knockback: TN('sumi', 'skill', 'knockback') });
        for (const t of hs) {
          washInk(t);
          if (gone(t) || t._killed) continue;
          applyStatus(t, { stun: b.stun });
          if (t.status && t.status.stun > 0) {
            if (typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(w);
            floatLabel(w, t, 'SEALED', F.alt);
          }
        }
        d.hit = hs;
        inkSplash(w, ax, ay, b.r, F, 1.1);
        w.fx.ring(ax, ay, 20, b.r * 1.15, F.main, 0.35, 9);
        w.fx.light(ax, ay - 30, b.r * 2.6, F.main, 0.4, 1.1);
        if (hs.length) { w.hitstop(0.035); w.shake(5, 0.16); }
        sfx(w, 'hit_heavy', ax, { pitch: 0.9, vol: 0.5 }); sfx(w, 'shield', ax, { pitch: 0.6, vol: 0.4 });
      }
    }, ground(e, ctx, w) {
      const T = (w && w.time) || e.t, u = Math.min(1, e.t / Math.max(0.01, b.delay * 0.9));
      const a = e.data.fired ? Math.max(0, 1 - (e.t - b.delay) / 0.5) : Math.min(1, e.t * 6);
      if (a <= 0.01) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(F.main, 0.55 * a); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(ax, ay, b.r, b.r * 0.46, 0, 0, TAU * u); ctx.stroke();
      glow(ctx, ax, ay, b.r, F.main, 0.18 * a * (0.8 + 0.2 * Math.sin(T * 12)));
      ctx.restore();
      drawGlyph(ctx, G, ax, ay, b.r * 0.62, u, F, a, 0.5, 1.2);
    }, render(e, ctx) {
      // the glyph flares up off the ground as it detonates
      if (!e.data.fired) return;
      const k = (e.t - b.delay) / 0.45;
      if (k > 1) return;
      ctx.save(); ctx.globalAlpha *= 1 - k;
      drawGlyph(ctx, G, ax, ay - 40 - k * 90, b.r * (0.5 + k * 0.35), 1, F, 1, 1, 1);
      ctx.restore();
    }, lights(e, L) { L.add(ax, ay - 20, b.r * 1.5, { color: F.main, intensity: 0.5, glow: 0.3 }); } });
  } },
  sumi_ult: { cast(world, p, aim) {
    // A giant GLOWING scroll unrolls flat across the floor (ground layer, under the units). Luminous ink characters are
    // written onto it one by one; each glows brighter for `fall` s, then bursts upward as a pillar of light and ink
    // (hitCircle hitR) hitting the foes standing on it. When the last one has burst, a red seal stamps onto the scroll.
    const b = S(p).ult, F = p.hero.fx, h = p.height || 108;
    const [cx, cy] = clampReach(p, aim, b.reach), HL = b.len / 2, HW = b.width / 2;
    const onScroll = (t) => Math.abs(t.x - cx) <= HL + (t.r || 0) * 0.5 && Math.abs(t.y - cy) <= HW + (t.r || 0) * 0.5;
    const gap = b.dur / Math.max(1, b.count - 1), endT = b.unroll + b.dur + b.fall + TN('sumi', 'ult', 'sealDelay'), fadeAt = endT + 0.9, life = fadeAt + 0.8;
    const fadeOf = (t) => (t > fadeAt ? Math.max(0, 1 - (t - fadeAt) / 0.7) : 1);
    // faint pre-printed text on the scroll (rows of small dim glyphs) + rising light motes
    const faint = [];
    for (let gx = -HL + 70; gx < HL - 40; gx += 86) for (let gy = -HW + 70; gy < HW - 40; gy += 92) faint.push([cx + gx + rng.range(-8, 8), cy + gy + rng.range(-6, 6), (rng.next() * GLYPHS.length) | 0]);
    const motes = Array.from({ length: 34 }, () => ({ x: cx + rng.range(-1, 1) * HL * 0.95, y: cy + rng.range(-1, 1) * HW * 0.9, ph: rng.next(), sp: 0.5 + rng.next() * 0.6 }));
    const lum = { alt: F.alt, ink: F.core, core: '#ffffff' }, inkP = { alt: F.main, ink: F.ink, core: F.core };
    p.casting = Math.max(p.casting || 0, TN('sumi', 'ult', 'castLock'));
    p.poseF = 2; p.poseT = 0.55;
    shout(p, 'scroll', 1, 2.2, true);
    world.fx.flashScreen(F.alt, 0.25, 0.14);
    world.fx.light(p.x, p.y - h * 0.6, 380, F.main, 0.6, 1);
    sfx(world, 'curse', cx, { pitch: 0.8, vol: 0.5 }); sfx(world, 'holy', cx, { pitch: 0.6, vol: 0.4 });
    return spawnEffect(world, { x: cx, y: cy, life, topLayer: true, data: { C: [], n: 0, next: b.unroll, hits: 0, foesHit: new Set(), sealed: false, sealT: -1 }, update(e, w, dt) {
      const d = e.data;
      while (d.n < b.count && e.t >= d.next) {
        let x = cx + rng.range(-0.9, 0.9) * HL, y = cy + rng.range(-0.75, 0.75) * HW;
        if (d.n % TN('sumi', 'ult', 'markEvery') === TN('sumi', 'ult', 'markEvery') - 1) {   // every 3rd character is written under a live foe on the scroll
          const L = w.enemies.filter((t) => live(t) && !t.untargetable && onScroll(t));
          if (L.length) { const t = L[(rng.next() * L.length) | 0]; x = t.x + rng.range(-14, 14); y = t.y + rng.range(-10, 10); }
        }
        d.C.push({ x, y, t: 0, hit: false, g: GLYPHS[(rng.next() * GLYPHS.length) | 0], s: 0.9 + rng.next() * 0.35 });
        d.n++; d.next += gap;
      }
      for (const c of d.C) {
        c.t += dt;
        if (!c.hit && c.t >= b.fall) {
          c.hit = true;
          const hs = hitCircle(w, p, c.x, c.y, b.hitR, b.dmg, { isUlt: true, kind: 'dark', color: F.main, flash: 0.06, knockback: TN('sumi', 'ult', 'charKb'), filter: onScroll });
          for (const t of hs) d.foesHit.add(t);
          d.hits += hs.length;
          w.particles.burst('spark', c.x, c.y - 20, 5, { colors: ['#ffffff', F.main, F.alt], speed: 1.1 });
          if (hs.length) w.shake(2, 0.06);
          if (d.n & 1) sfx(w, 'swing', c.x, { pitch: 1.2 + rng.next() * 0.4, vol: 0.25 });
        }
      }
      if (e.t < fadeAt && Math.random() < dt * 30) { const m = motes[(Math.random() * motes.length) | 0]; w.particles.emit('magic', m.x, m.y, { n: 1, speed: 0.3, colors: ['#ffffff', F.main, F.alt] }); }
      if (!d.sealed && d.n >= b.count && e.t >= endT) {
        d.sealed = true; d.sealT = e.t;
        for (const t of hitCircle(w, p, cx, cy, Math.hypot(HL, HW) + TN('sumi', 'ult', 'sealRPad'), b.sealDmg, { isUlt: true, kind: 'dark', color: '#ff4a3a', flash: 0.14, filter: onScroll, knockback: TN('sumi', 'ult', 'sealKb') })) d.foesHit.add(t);
        w.fx.flashScreen('#ff6a50', 0.18, 0.12);
        w.fx.ring(cx, cy, 30, HL * 0.8, F.seal, 0.45, 10);
        w.fx.light(cx, cy - 40, HL * 1.2, F.seal, 0.5, 1.2);
        w.particles.burst('spark', cx, cy - 20, 24, { colors: ['#ffffff', F.seal, F.gold], speed: 1.8 });
        w.hitstop(0.06); w.shake(8, 0.25);
        sfx(w, 'hit_heavy', cx, { pitch: 0.6, vol: 0.7 });
      }
    }, ground(e, ctx, w) {
      const T = (w && w.time) || e.t, d = e.data, u = easeOutCubic(Math.min(1, e.t / b.unroll));
      const a = Math.min(1, e.t * 8) * fadeOf(e.t);
      if (a <= 0.01) return;
      const hl = HL * u, top = cy - HW, bot = cy + HW, pulse = 0.85 + 0.15 * Math.sin(T * 4);
      ctx.save();
      // soft glow halo around the scroll (light spilling onto the floor)
      ctx.globalCompositeOperation = 'lighter';
      for (const [pad, al] of [[70, 0.06], [40, 0.1], [18, 0.16]]) {
        ctx.fillStyle = rgba(F.main, al * a * pulse);
        ctx.fillRect(cx - hl - pad, top - pad * 0.6, (hl + pad) * 2, HW * 2 + pad * 1.2);
      }
      // the parchment, lit from within
      ctx.globalCompositeOperation = 'source-over';
      const a0 = ctx.globalAlpha;
      ctx.globalAlpha = a0 * 0.8 * a;
      let g = null;
      try { g = ctx.createLinearGradient(0, top, 0, bot); g.addColorStop(0, F.paper2); g.addColorStop(0.5, F.paper); g.addColorStop(1, F.paper2); } catch (err) { g = null; }
      ctx.fillStyle = g || F.paper;
      ctx.fillRect(cx - hl, top, hl * 2, HW * 2);
      ctx.globalAlpha = a0;
      ctx.globalCompositeOperation = 'lighter';
      try {
        const rg = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(20, hl));
        rg.addColorStop(0, rgba(F.main, 0.16 * a)); rg.addColorStop(0.6, rgba(F.main, 0.07 * a)); rg.addColorStop(1, rgba(F.main, 0));
        ctx.fillStyle = rg; ctx.fillRect(cx - hl, top, hl * 2, HW * 2);
      } catch (err) { /* stub canvas */ }
      // gold border + glowing edges
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = rgba(F.gold, 0.9 * a); ctx.lineWidth = 4;
      ctx.strokeRect(cx - hl + 6, top + 12, Math.max(0, hl * 2 - 12), HW * 2 - 24);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(F.main, 0.55 * a * pulse); ctx.lineWidth = 7;
      ctx.strokeRect(cx - hl, top, hl * 2, HW * 2);
      ctx.strokeStyle = rgba(F.core, 0.6 * a); ctx.lineWidth = 2;
      ctx.strokeRect(cx - hl, top, hl * 2, HW * 2);
      ctx.restore();
      // faint pre-printed characters (only where the scroll has unrolled)
      for (const [fx, fy, gi] of faint) if (Math.abs(fx - cx) < hl - 30) drawGlyph(ctx, GLYPHS[gi], fx, fy, 20, 1, { alt: F.main, ink: F.dark, core: F.core }, a * 0.35, 0.55, 0.6);
      // the rollers at both ends
      ctx.save();
      for (const sgn of [-1, 1]) {
        const rx = cx + sgn * hl;
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = rgba(F.wood, a); ctx.fillRect(rx - 13, top - 18, 26, HW * 2 + 36);
        ctx.fillStyle = rgba(F.gold, a); ctx.fillRect(rx - 17, top - 26, 34, 12); ctx.fillRect(rx - 17, bot + 14, 34, 12);
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, rx, top - 20, 26, F.gold, 0.6 * a); glow(ctx, rx, bot + 20, 26, F.gold, 0.6 * a);
      }
      ctx.restore();
      // luminous characters: written in, glowing brighter until they burst; afterwards a soft ink trace stays
      for (const c of d.C) {
        const k = Math.min(1, c.t / b.fall), sz = 38 * c.s;
        if (!c.hit) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, c.x, c.y, sz * (1.5 + k), F.main, (0.35 + 0.55 * k) * a); glow(ctx, c.x, c.y, sz * 0.8, F.core, 0.4 * k * a); ctx.restore();
          drawGlyph(ctx, c.g, c.x, c.y, sz, Math.min(1, k * 1.8), inkP, a, 0.55, 1.1);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          drawGlyph(ctx, c.g, c.x, c.y, sz, Math.min(1, k * 1.8), lum, a * (0.4 + 0.6 * k), 0.55, 0.7);
          ctx.restore();
        } else {
          const age = c.t - b.fall;
          drawGlyph(ctx, c.g, c.x, c.y, sz, 1, { alt: F.alt, ink: F.ink, core: F.main }, a * Math.max(0.45, 1 - age * 2), 0.55, 0.9);
          if (age < 0.35) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, c.x, c.y, sz * 2.4, F.core, (1 - age / 0.35) * 0.8 * a); ctx.restore(); }
        }
      }
      // the red seal stamped onto the scroll
      if (d.sealed) {
        const k = Math.min(1, (e.t - d.sealT) / 0.12), sz = 150;
        ctx.save(); ctx.globalAlpha *= a * k;
        ctx.fillStyle = rgba(F.seal, 0.88); ctx.fillRect(cx - sz / 2, cy - sz * 0.28, sz, sz * 0.56);
        ctx.strokeStyle = rgba('#fff2e0', 0.85); ctx.lineWidth = 4; ctx.strokeRect(cx - sz / 2 + 9, cy - sz * 0.28 + 7, sz - 18, sz * 0.56 - 14);
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, cx, cy, sz * 1.2, F.seal, 0.5 * Math.max(0.3, 1 - (e.t - d.sealT)));
        ctx.restore();
        drawGlyph(ctx, GLYPHS[3], cx, cy, sz * 0.3, 1, { alt: '#ffb0a0', ink: '#fff2e0', core: '#ffffff' }, a * k, 0.5, 0.7);
      }
    }, render(e, ctx, w) {
      const T = (w && w.time) || e.t, d = e.data, u = Math.min(1, e.t / b.unroll), a = fadeOf(e.t);
      // light rising from the scroll: drifting motes
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const m of motes) {
        if (Math.abs(m.x - cx) > HL * u) continue;
        const q = (m.ph + T * m.sp * 0.5) % 1, yy = m.y - q * 150;
        glow(ctx, m.x + Math.sin(T * 2 + m.ph * 9) * 6, yy, 10, F.main, 0.55 * a * Math.sin(q * Math.PI));
      }
      // characters bursting upward: a pillar of light
      for (const c of d.C) {
        if (!c.hit) continue;
        const age = c.t - b.fall;
        if (age > 0.45) continue;
        const f = 1 - age / 0.45, sz = 38 * c.s, wd = sz * 0.55 * f + 4;
        try {
          const pg = ctx.createLinearGradient(0, c.y - 260, 0, c.y);
          pg.addColorStop(0, rgba(F.main, 0)); pg.addColorStop(1, rgba(F.core, 0.55 * f * a));
          ctx.fillStyle = pg;
        } catch (err) { ctx.fillStyle = rgba(F.main, 0.3 * f * a); }
        ctx.fillRect(c.x - wd, c.y - 260, wd * 2, 260);
      }
      ctx.restore();
      // ... and the glyph itself lifting off the scroll
      for (const c of d.C) {
        if (!c.hit) continue;
        const age = c.t - b.fall;
        if (age > 0.45) continue;
        const k = age / 0.45;
        ctx.save(); ctx.globalAlpha *= (1 - k) * a;
        drawGlyph(ctx, c.g, c.x, c.y - 30 - k * 150, 38 * c.s * (1 + k * 0.4), 1, inkP, 1, 1, 1);
        ctx.restore();
      }
      // the seal coming down onto the scroll
      if (d.n >= b.count && !d.sealed) {
        const k = Math.min(1, (e.t - (endT - 0.35)) / 0.35);
        if (k > 0) {
          const sz = 150, yy = cy - 260 * (1 - k * k);
          ctx.save(); ctx.globalAlpha *= k;
          ctx.fillStyle = rgba(F.seal, 0.9); ctx.fillRect(cx - sz / 2, yy - sz * 0.5, sz, sz);
          ctx.strokeStyle = rgba('#fff2e0', 0.9); ctx.lineWidth = 5; ctx.strokeRect(cx - sz / 2 + 10, yy - sz * 0.5 + 10, sz - 20, sz - 20);
          ctx.globalCompositeOperation = 'lighter'; glow(ctx, cx, yy, sz, F.seal, 0.5);
          ctx.restore();
        }
      }
    }, lights(e, L) {
      const u = Math.min(1, e.t / b.unroll), a = fadeOf(e.t);
      L.add(cx, cy - 20, HL * u + 140, { color: F.main, intensity: 0.6 * a, glow: 0.3 });
      for (const c of e.data.C) if (!c.hit || c.t - b.fall < 0.25) L.add(c.x, c.y - 30, 120, { color: F.main, intensity: 0.5, glow: 0.3 });
      if (e.data.sealed) L.add(cx, cy - 20, 300, { color: F.seal, intensity: 0.6 * a, glow: 0.3 });
    } });
  } },
};

// ================================================================== Solenne helpers
/** Noon Blessing on an ally: +amt damage for dur s (combat.js noonMul) + a little sun over the head. */
export function noonBless(world, a, amt, dur, F) {
  if (gone(a)) return;
  const until = world.time + dur;
  a._noonAmt = a._noonUntil > world.time ? Math.max(a._noonAmt || 0, amt) : amt;
  a._noonUntil = Math.max(a._noonUntil || 0, until);
  const old = a._noonFx;
  if (old && !old.dead) { old.life = Math.max(old.life, old.t + (a._noonUntil - world.time)); return; }
  const fx = a._noonFx = spawnEffect(world, { x: a.x, y: a.y, life: a._noonUntil - world.time, topLayer: true, update(e) {
    if (gone(a) || !(a._noonUntil > (world.time || 0))) { e.t = Math.max(e.t, e.life - 0.01); return; }
    e.x = a.x; e.y = a.y;
  }, render(e, ctx, w) {
    if (gone(a)) return;
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 4), hh = a.height || 100;
    const sx = a.x, sy = a.y - hh * 1.08 - 6 + Math.sin(T * 3) * 3;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, sx, sy, 26, F.main, 0.6 * k);
    ctx.strokeStyle = rgba(F.main, 0.85 * k); ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const q = T * 1.5 + i * TAU / 8; ctx.moveTo(sx + Math.cos(q) * 8, sy + Math.sin(q) * 8); ctx.lineTo(sx + Math.cos(q) * 13, sy + Math.sin(q) * 13); }
    ctx.stroke();
    ctx.fillStyle = rgba(F.core, 0.95 * k); ctx.beginPath(); ctx.arc(sx, sy, 5.5, 0, TAU); ctx.fill();
    ctx.restore();
  }, end() { if (a._noonFx === fx) a._noonFx = null; } });
}
/** Heal an ally (x powerCurve) and give the Noon Blessing trait buff. Returns HP healed. */
function sunHeal(world, p, a, amount) {
  const tr = p.hero.trait || {}, F = p.hero.fx;
  const got = heal(world, a, amount * powerCurve(p), p);
  noonBless(world, a, tr.buff || 0.1, tr.keep || 4, F);
  return got;
}
/** Sun ward bubble on an ally: adds `amt` to a.shield, removes what is left of it after `dur` s. */
function sunWard(world, a, amt, dur, F) {
  const old = a._sunWard;
  if (old && !old.dead) { a.shield = Math.max(0, (a.shield || 0) - old.data.left); old.data.left = 0; old.t = old.life; }
  a.shield = (a.shield || 0) + amt;
  const fx = a._sunWard = spawnEffect(world, { x: a.x, y: a.y, life: dur, topLayer: true, data: { left: amt }, update(e, w) {
    if (gone(a)) { e.t = e.life; return; }
    e.x = a.x; e.y = a.y;
    const left = Math.min(e.data.left, Math.max(0, a.shield || 0));
    if (left <= 0 && e.data.left > 0) {
      e.data.left = 0; e.t = Math.max(e.t, e.life - 0.25);
      w.particles.burst('holy', a.x, a.y - (a.height || 100) * 0.5, 8, { colors: [F.main, '#ffffff'], r: 30 });
    } else e.data.left = left;
  }, render(e, ctx, w) {
    if (gone(a)) return;
    const h = a.height || 100, k = Math.min(1, e.t * 6) * Math.min(1, (e.life - e.t) * 4), str = Math.max(0.25, e.data.left / amt), T = (w && w.time) || e.t;
    if (k <= 0) return;
    const cx = a.x, cy = a.y - h * 0.48, rx = Math.max(46, h * 0.46), ry = h * 0.62;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba(F.main, 0.08 * k * str); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(F.main, 0.55 * k * str); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(F.tide, 0.5 * k * str); ctx.lineWidth = 2;
    const sw = T * 2; ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.95, ry * 0.95, 0, sw, sw + 1.2); ctx.stroke();
    ctx.restore();
  }, end() {
    if (a._sunWard === fx) a._sunWard = null;
    if (fx.data.left > 0) a.shield = Math.max(0, (a.shield || 0) - fx.data.left);
    fx.data.left = 0;
  } });
  return fx;
}
/** Sun sigil on the ground: ring, 12 rays, rotating rune ticks, inner wave line. */
function drawSunSigil(ctx, x, y, r, F, a, T) {
  const ry = r * 0.46;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  try {
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, rgba(F.core, 0.28 * a)); g.addColorStop(0.6, rgba(F.main, 0.12 * a)); g.addColorStop(1, rgba(F.main, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r, ry, 0, 0, TAU); ctx.fill();
  } catch (e) { /* stub canvas */ }
  for (const [k, lw, col, al] of [[1, 5, F.main, 0.6], [1, 2, F.core, 0.95], [0.62, 2.5, F.main, 0.8], [0.3, 2, F.core, 0.8]]) {
    ctx.strokeStyle = rgba(col, al * a); ctx.lineWidth = lw; ctx.beginPath(); ctx.ellipse(x, y, r * k, ry * k, 0, 0, TAU); ctx.stroke();
  }
  ctx.strokeStyle = rgba(F.main, 0.85 * a); ctx.lineWidth = 3; ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const q = T * 0.35 + i * TAU / 12, c = Math.cos(q), s = Math.sin(q), l0 = 0.34, l1 = i % 2 ? 0.55 : 0.6;
    ctx.moveTo(x + c * r * l0, y + s * ry * l0); ctx.lineTo(x + c * r * l1, y + s * ry * l1);
  }
  ctx.stroke();
  ctx.strokeStyle = rgba(F.tide, 0.8 * a); ctx.lineWidth = 2.4; ctx.beginPath();
  for (let i = 0; i <= 64; i++) {
    const q = i / 64 * TAU, rr = 0.8 + 0.04 * Math.sin(q * 10 - T * 3);
    const px = x + Math.cos(q) * r * rr, py = y + Math.sin(q) * ry * rr;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

/** Sun-Sigil Bolt: a small spinning sun disc with rays and a warm trail. */
class SunBolt extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, F = this.fxp, T = this.age * 9 + this.seed;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    this._trail((tx, ty, k) => { ctx.fillStyle = rgba(F.main, 0.4 * k); ctx.beginPath(); ctx.arc(tx, ty, 8 * k + 2, 0, TAU); ctx.fill(); });
    glow(ctx, x, y, 50, F.main, 0.7);
    ctx.strokeStyle = rgba(F.main, 0.95); ctx.lineWidth = 2.4; ctx.beginPath();
    for (let i = 0; i < 8; i++) { const q = T + i * TAU / 8; ctx.moveTo(x + Math.cos(q) * 9, y + Math.sin(q) * 9); ctx.lineTo(x + Math.cos(q) * 16, y + Math.sin(q) * 16); }
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = F.main; ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.fill();
    ctx.fillStyle = F.core; ctx.beginPath(); ctx.arc(x - 1, y - 1, 4.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = F.tide; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.stroke();
    ctx.restore();
  }
}

Object.assign(ABILITIES_ELVES, {
  solenne_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, n = p.stats.projectiles || 1, fan = (n - 1) * TN('solenne', 'basic', 'fanDeg') * Math.PI / 180;
    for (let i = 0; i < n; i++) {
      const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * fan : 0), m = handPos(p, a);
      const pr = new SunBolt({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, speed: b.speed, dmg: b.dmg, pierce: 0, homing: b.homing,
        kind: 'holy', life: b.range / b.speed, radius: TN('solenne', 'basic', 'projR'), glow: 110, color: F.main,
        onHit(w, t, q) { impactFx(w, q.x, q.y - q.z, F.main, 0.75); w.particles.burst('spark', q.x, q.y - q.z, 4, { colors: ['#ffffff', F.main, F.tide], speed: 0.8 }); } });
      pr.fxp = F;
      world.add(pr);
    }
    const m = handPos(p, aim.angle);
    muzzleFx(world, m.x, m.y - m.z, aim.angle, F.main, 0.7);
    sfx(world, 'holy', p.x, { vol: 0.3, pitch: 1.6 + Math.random() * 0.15 });
  } },
  solenne_skill: { cast(world, p) {
    const b = S(p).skill, F = p.hero.fx, x = p.x, y = p.y;
    p.casting = Math.max(p.casting || 0, TN('solenne', 'skill', 'castLock'));
    p.poseF = 3; p.poseT = 0.45;
    shout(p, 'sunwell', 0.5, 1.5);
    let healed = 0;
    for (const a of world.playersInRadius(x, y, b.r)) {
      healed += sunHeal(world, p, a, b.heal);
      if (a.sanity != null) a.sanity = Math.min(100, a.sanity + b.sanity);
      if (b.ward > 0) sunWard(world, a, b.ward, b.wardDur, F);
      world.particles.burst('heal', a.x, a.y - 50, 10, { r: 24 });
      world.fx.ring(a.x, a.y, 8, 64, F.main, 0.45, 5);
    }
    const hs = hitCircle(world, p, x, y, b.r, b.dmg, { kind: 'holy', isSkill: true, knockback: b.knockback, color: F.main });
    for (const t of hs) world.particles.burst('spark', t.x, hy(t), 4, { colors: ['#ffffff', F.tide], speed: 0.9 });
    world.fx.ring(x, y, 30, b.r, F.main, 0.5, 10);
    world.fx.ring(x, y, 20, b.r * 1.05, F.tide, 0.6, 5);
    world.fx.light(x, y - 40, b.r * 1.6, F.main, 0.5, 0.7);
    sfx(world, 'heal', x); sfx(world, 'holy', x, { pitch: 1.2, vol: 0.4 });
    return spawnEffect(world, { x, y, life: 0.9, data: { healed, hit: hs.length }, ground(e, ctx, w) {
      const k = e.t / 0.9, open = easeOutCubic(Math.min(1, k * 2.2)), a = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
      drawSunSigil(ctx, x, y, b.r * open, F, a, (w && w.time) || e.t);
    }, lights(e, L) { L.add(x, y - 20, b.r * 1.3, { color: F.main, intensity: 0.6 * (1 - e.t / 0.9), glow: 0.3 }); } });
  } },
  solenne_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx, x = p.x, y = p.y;
    p.casting = Math.max(p.casting || 0, TN('solenne', 'ult', 'castLock'));
    p.poseF = 2; p.poseT = 0.55;
    shout(p, 'tide', 1, 2.2, true);
    const src = world.addLightSource({ x, y, r: b.r, life: b.dur, visual: false, color: F.main });
    world.fx.flashScreen('#fff2c0', 0.3, 0.2);
    world.particles.burst('holy', x, y - 80, 30, { r: 60 });
    sfx(world, 'holy', x, { pitch: 0.7 }); sfx(world, 'pray_done', x, { vol: 0.6 });
    let healed = 0;
    for (const a of world.playersInRadius(x, y, b.r)) {
      healed += sunHeal(world, p, a, b.heal);
      noonBless(world, a, b.buff, b.buffDur, F);
      world.particles.burst('heal', a.x, a.y - 50, 12, { r: 26 });
    }
    return spawnEffect(world, { x, y, life: b.dur, data: { hit: new Set(), tick: TN('solenne', 'ult', 'healTick'), healed }, update(e, w, dt) {
      const d = e.data;
      // the tide ring rolls out: foes the wave front reaches are hit once
      const front = b.r * easeOutCubic(Math.min(1, e.t / b.wave));
      if (e.t <= b.wave + 0.05) {
        const fresh = w.enemies.filter((t) => live(t) && !d.hit.has(t) && Math.hypot(t.x - x, (t.y - y) / 0.75) <= front + (t.r || 0));
        for (const t of fresh) {
          d.hit.add(t);
          const hs = hitCircle(w, p, t.x, t.y, 1, b.dmg, { isUlt: true, kind: 'water', color: F.tide, flash: 0.1, knockback: b.knockback, from: { x, y }, filter: (q) => q === t });
          if (hs.length) { applyStatus(t, { slow: { amt: b.slow, dur: b.slowDur } }); w.particles.burst('spark', t.x, hy(t), 6, { colors: ['#ffffff', F.tide, F.main], speed: 1.2 }); }
        }
      }
      d.tick -= dt;
      if (d.tick <= 0) {
        d.tick += TN('solenne', 'ult', 'healTick');
        for (const a of w.playersInRadius(x, y, b.r)) d.healed += heal(w, a, b.hps * TN('solenne', 'ult', 'healTick') * powerCurve(p), p);
      }
      if (Math.random() < dt * 20) { const q = Math.random() * TAU, r = Math.sqrt(Math.random()) * b.r; w.particles.emit('holy', x + Math.cos(q) * r, y + Math.sin(q) * r * 0.75, { n: 1, speed: 0.25 }); }
    }, end(e, w) { w.removeLightSource(src); w.fx.ring(x, y, b.r, b.r * 0.4, F.main, 0.4, 6); }, ground(e, ctx, w) {
      const T = (w && w.time) || e.t, k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 2);
      drawSunSigil(ctx, x, y, b.r, F, k * 0.85, T);
      // the tide ring
      if (e.t < b.wave + 0.4) {
        const u = easeOutCubic(Math.min(1, e.t / b.wave)), fa = e.t < b.wave ? 1 : 1 - (e.t - b.wave) / 0.4;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const [lw, col, al, s] of [[26, F.tide, 0.3, 1], [10, F.tide, 0.7, 1], [4, '#ffffff', 0.9, 1.01]]) {
          ctx.strokeStyle = rgba(col, al * fa); ctx.lineWidth = lw;
          ctx.beginPath(); ctx.ellipse(x, y, Math.max(1, b.r * u * s), Math.max(1, b.r * 0.75 * u * s), 0, 0, TAU); ctx.stroke();
        }
        ctx.restore();
      }
    }, render(e, ctx, w) {
      // the sun rises above her
      const T = (w && w.time) || e.t, k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 2), rise = easeOutCubic(Math.min(1, e.t / 0.7));
      const sx = x, sy = y - 160 - rise * 220, sr = 46 + 10 * Math.sin(T * 2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, sx, sy, sr * 4, F.main, 0.35 * k);
      glow(ctx, sx, sy, sr * 2, F.core, 0.6 * k);
      ctx.strokeStyle = rgba(F.main, 0.8 * k); ctx.lineWidth = 4; ctx.beginPath();
      for (let i = 0; i < 16; i++) { const q = T * 0.6 + i * TAU / 16, l = i % 2 ? 1.5 : 1.85; ctx.moveTo(sx + Math.cos(q) * sr * 1.15, sy + Math.sin(q) * sr * 1.15); ctx.lineTo(sx + Math.cos(q) * sr * l, sy + Math.sin(q) * sr * l); }
      ctx.stroke();
      ctx.fillStyle = rgba(F.core, 0.9 * k); ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(F.tide, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath();
      for (let i = 0; i <= 24; i++) { const u = i / 24, px = sx - sr * 0.8 + u * sr * 1.6, py = sy + sr * 0.25 + Math.sin(u * TAU * 1.5 + T * 3) * 7; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
      ctx.stroke();
      // light shafts down to the ground
      ctx.fillStyle = rgba(F.main, 0.08 * k); ctx.beginPath(); ctx.moveTo(sx - sr * 0.6, sy); ctx.lineTo(x - b.r * 0.7, y); ctx.lineTo(x + b.r * 0.7, y); ctx.lineTo(sx + sr * 0.6, sy); ctx.fill();
      ctx.restore();
    }, lights(e, L) { L.add(x, y - 20, b.r * 1.3, { color: F.main, intensity: 0.85 * Math.min(1, (e.life - e.t) * 2), soft: 0.5, glow: 0.22 }); } });
  } },
});
