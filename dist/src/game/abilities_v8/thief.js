// V8 Explore heroes, group "thief": ability implementations, same contract as src/game/abilities_v7.js
// ({ cast(world, player, aim) } on the strike frame). Merged into ABILITIES by src/game/abilities_v8/index.js.
// Numbers live in HEROES_V8_THIEF.<id>.stats (src/data/heroes_v8/thief.js); damage goes through combat.dealDamage, so
// ATK / level / gear / monster DEF scale everything.
//
// Traits are implemented HERE (no combat.js hook): every hit of these six heroes goes through hurt(), which applies
//   Toxic Humor (jinx: +vsPoison vs poisoned monsters), Monster Hunter (vesper: +vsBig vs elites / bosses) and
//   Pickpocket (kit: +per x coins held; each hit rolls `chance` to steal a coin). Desert Rhythm (zahra) shortens her
//   next basic-attack cooldown by +per x stacks; Warm Hospitality (hana) adds an ASPD buff to everyone Hana heals;
//   Swallow's Eye (mei) pre-rolls her blade / dart crits with +crit; a critical blade strike sends a jade feather cut
//   to one more monster close to the target (meiStrike).
//   Coins / rhythm stacks are shown by pips() (gold coins / bells orbiting the hero) which also ticks their timers.
//
//   jinx_basic    Trick Cards        ThiefProj look 'card' (spinning playing card), pierces b.pierce monsters.
//   jinx_skill    Poison Card Fan    fan of `count` poison cards (look 'pcard'); each hit adds a Poison stack (own DoT: t._v8poison,
//                                    green bubbles + drop pips, ticks every 0.5 s through dealDamage isDot).
//   jinx_ult      Grand Finale       (ultTarget) a jack-in-the-box lands and pops; a cyclone of glowing cards spins for
//                                    `dur` s (tick dmg, pull, one poison stack per monster), spotlights + confetti, then a
//                                    firework finale (finaleDmg + stun, 'TA-DA!').
//   vesper_basic  Wrist Crossbow     ThiefProj look 'bolt' (silver bolt, crimson fletching).
//   vesper_skill  Silver Stake       hop back `hop` px (leap), a heavy stake sweeps a line (pierce all, width); the first
//                                    monster hit is pinned (stun, stake stuck in the ground).
//   vesper_ult    Silver Dawn        (ultTarget) a silver cross brands the ground under a blood moon; `stakes` stakes rain
//                                    along its arms (stakeDmg each), then a pillar of dawn light (dmg + stun).
//   kit_basic     Jeweled Daggers    3-hit combo: two stabs (arc), then a spin (spinR); combo resets after 1.2 s.
//   kit_skill     Smash & Grab       straight dash (dist) through monsters: dmg + a guaranteed coin from each.
//   kit_ult       Grand Heist        untargetable blink-strikes on monsters within r (strikes in dur s, coin each), then
//                                    JACKPOT burst at the centroid of the loot (burstDmg + perCoin x coins held).
//   hana_basic    Steel Fan          boomerang fan: flies `range` px and returns to Hana; hits once out, once back.
//   hana_skill    Fan Dance          360° tea-leaf gust (r, knockback) + heal for Hana and allies within healR.
//   hana_ult      Lantern Tea Garden lantern ring (r) for dur s at the cast point: tick dmg + slow, allies inside heal
//                                    hps x max HP / s (light source), ends with a gust (endDmg).
//   mei_basic     Jade Swallow Blades melee twin-sword string: 2 alternating arc slashes (dmg), then a Swallow Sweep
//                                    spin (finalR, finalDmg); jade feathers flutter off every swing. No projectiles.
//   mei_skill     Swallow Dive       leap (invulnerable, jade wings) to the aim point: landing burst + a ring of darts,
//                                    +speed buff.
//   mei_ult       Thousand Swallows  `birds` steering swallows hunt monsters within range for dur s, `dives` hits each.
//   zahra_basic   Crescent Dance     wide alternating slashes, every 3rd a full spin; Desert Rhythm stacks.
//   zahra_skill   Mirage Step        dash (line dmg) leaving 2 dancing sand mirages (tick dmg + slow).
//   zahra_ult     Desert Sun         sun mandala following Zahra for dur s (she spins: p.whirl), `blades` orbiting
//                                    crescents cut monsters (tick), then Solar Flare (flareDmg + burn).
import { spawnEffect } from '../entity.js';
import { dealDamage, heal, applyStatus, areaFoe } from '../combat.js';
import { rng, easeOutCubic, easeOutBack, angleDiff } from '../../core/math.js';
import { glow, rgba, starPath, drawShadow, drawSprite, roundRect } from '../../core/render.js';
import { HeroProjectile, impactFx, zoneDisc, sfx, handPos, slashFx, floatLabel, muzzleFx, runeRing } from '../abilities_fx.js';
import { TN } from '../kit_tune.js';
import { addEffect } from '../effects.js';
import { critBase } from '../mtw_hit.js';   // ONE crit formula: Critical - Lucky (audit 2026-10-25)

const DEG = Math.PI / 180, TAU = Math.PI * 2;
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const foe = (e) => !!e && !e.dead && !e._killed && !e.untargetable && e.hp > 0;
const foeA = areaFoe(foe);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
/** circle / arcHit / lineHit: a SKILL / ULT call (or opts.aoe) is an area hit; basics (no isSkill / isUlt) stay single-target. */
const areaOf = (o) => !o.basic && !o.single && !!(o.aoe || o.isSkill || o.isUlt);
const gone = (a) => !a || a.dead || a.downed || a.out;
const chestY = (p) => p.y - p.height * 0.42;
const midY = (t) => t.y - (t.height || 80) * 0.5;
const hopOf = (p) => (p.hopOffset ? p.hopOffset() : 0);
const say = (p, key, chance = 1, dur = 1.5, important = false) => {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
};

// ================================================================== traits + damage
/** Alex's poison on a monster ({stacks, t, dps, src}) or null. */
function poisonOf(t) { const s = t && t._v8poison; return s && s.t > 0 ? s : null; }
/** Kitty's stolen coins (0 when none / expired). */
function coins(p) { const k = p && p._kitCoins; return k && k.t > 0 ? k.n : 0; }

function traitMul(p, t) {
  const T = p && p.hero && p.hero.trait;
  if (!T || !t) return 1;
  if (T.id === 'toxic_humor') return poisonOf(t) ? 1 + (T.vsPoison || 0.2) : 1;
  if (T.id === 'monster_hunter') return t.boss || t.elite ? 1 + (T.vsBig || 0.25) : 1;
  if (T.id === 'pickpocket') return 1 + coins(p) * (T.per || 0.04);
  return 1;
}
/** Every hit of these heroes: trait multiplier -> dealDamage -> on-hit trait procs (Pickpocket). Returns dmg dealt. */
function hurt(world, p, t, dmg, o = {}) {
  if (!(o.aoe ? foeA(t) : foe(t))) return 0;
  const d = dealDamage(world, t, dmg * traitMul(p, t), Object.assign({ source: p, kind: 'phys' }, o));
  if (d > 0 && !o.noSteal) {
    const T = p.hero.trait;
    if (T && T.id === 'pickpocket' && rng.chance(T.chance || 0.15)) stealCoin(world, p, t);
  }
  return d;
}
function strip(o) { const c = Object.assign({}, o); delete c.exclude; delete c.filter; return c; }
/** Circle hit (like combat.hitCircle, through hurt()). */
function circle(world, p, x, y, r, dmg, o = {}) {
  const hit = [], area = areaOf(o), ok = area ? foeA : foe;
  for (const t of world.enemies) {
    if (!ok(t) || (o.exclude && o.exclude.has(t)) || (o.filter && !o.filter(t))) continue;
    const dx = t.x - x, dy = t.y - y, rr = r + (t.r || 0);
    if (dx * dx + dy * dy <= rr * rr) hit.push(t);
  }
  const base = Object.assign({ from: { x, y } }, strip(o)); if (area) base.aoe = true;
  for (const t of hit) { hurt(world, p, t, dmg, base); if (o.exclude) o.exclude.add(t); }
  return hit;
}
/** Cone hit (like combat.hitArc). */
function arcHit(world, p, x, y, a, arc, r, dmg, o = {}) {
  const hit = [], area = areaOf(o), ok = area ? foeA : foe;
  for (const t of world.enemies) {
    if (!ok(t) || (o.exclude && o.exclude.has(t))) continue;
    const dx = t.x - x, dy = t.y - y, d = Math.hypot(dx, dy);
    if (d > r + (t.r || 0)) continue;
    if (d > (t.r || 0) + 8 && Math.abs(angleDiff(a, Math.atan2(dy, dx))) > arc / 2 + Math.atan2(t.r || 0, Math.max(1, d))) continue;
    hit.push(t);
  }
  const base = Object.assign({ from: { x, y } }, strip(o)); if (area) base.aoe = true;
  for (const t of hit) { hurt(world, p, t, dmg, base); if (o.exclude) o.exclude.add(t); }
  return hit;
}
/** Thick segment hit (like combat.hitLine); knockback pushes along the segment. */
function lineHit(world, p, x1, y1, x2, y2, w, dmg, o = {}) {
  const hit = [], vx = x2 - x1, vy = y2 - y1, len2 = vx * vx + vy * vy || 1, area = areaOf(o), ok = area ? foeA : foe;
  for (const t of world.enemies) {
    if (!ok(t) || (o.exclude && o.exclude.has(t))) continue;
    const u = Math.max(0, Math.min(1, ((t.x - x1) * vx + (t.y - y1) * vy) / len2));
    const px = x1 + vx * u, py = y1 + vy * u, rr = w / 2 + (t.r || 0);
    if ((t.x - px) ** 2 + (t.y - py) ** 2 <= rr * rr) hit.push(t);
  }
  const base = strip(o); if (area) base.aoe = true;
  if (base.kx == null && base.knockback) { const l = Math.sqrt(len2); base.kx = vx / l; base.ky = vy / l; }
  for (const t of hit) { hurt(world, p, t, dmg, base); if (o.exclude) o.exclude.add(t); }
  return hit;
}
function buff(world, a, key, v, t, label, color) {
  const b = a.buffs && a.buffs[key];
  if (!b) return false;
  const fresh = !(b.t > 0 && b.v >= v);
  b.v = Math.max(b.t > 0 ? b.v : 0, v); b.t = Math.max(b.t, t);
  if (label && fresh) floatLabel(world, a, label, color);
  return true;
}
/** Living heroes (party + CPU allies / summons / spirits). */
function heroes(world) {
  const out = [];
  for (const L of [world.players, world.allies]) if (L) for (const a of L) if (!a.dead && !a.downed && !a.out && a.hp > 0) out.push(a);
  return out;
}
/** Hana's heals: heal + Warm Hospitality (ASPD buff). */
function hanaHeal(world, p, a, amt, label) {
  const got = heal(world, a, amt, p);
  const T = p.hero.trait;
  if (T && T.id === 'warm_hospitality') buff(world, a, 'aspd', T.aspd || 0.15, T.dur || 4, label ? 'ASPD' : null, p.hero.fx.alt);
  return got;
}

// ================================================================== shared drawing
/** Soft vertical light column from y0 (top) to y1 (bottom), half width w. */
function softColumn(ctx, x, y0, y1, w, inner, outer, a) {
  if (a <= 0.005) return;
  const ch = (y1 - y0) / 2;
  ctx.save(); ctx.translate(x, y0 + ch); ctx.scale(w / ch, 1);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, ch);
  g.addColorStop(0, rgba(inner, a)); g.addColorStop(0.45, rgba(outer, a * 0.45)); g.addColorStop(1, rgba(outer, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, ch, 0, TAU); ctx.fill();
  ctx.restore();
}
/** Playing card centred at the origin (suit 0 spade, 1 diamond, 2 club, 3 heart). */
function drawCard(ctx, s, suit, F) {
  ctx.save(); ctx.scale(s, s);
  ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#2a1030'; ctx.lineWidth = 2;
  roundRect(ctx, -8, -11, 16, 22, 3); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = F.gold || '#ffd23a'; ctx.lineWidth = 1;
  roundRect(ctx, -6, -9, 12, 18, 2); ctx.stroke();
  ctx.fillStyle = suit % 2 ? '#e0203e' : '#2a1030';
  ctx.beginPath();
  if (suit === 1) { ctx.moveTo(0, -6); ctx.lineTo(4.5, 0); ctx.lineTo(0, 6); ctx.lineTo(-4.5, 0); ctx.closePath(); ctx.fill(); }
  else if (suit === 3) { ctx.arc(-2.4, -1.6, 2.7, 0, TAU); ctx.arc(2.4, -1.6, 2.7, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(-5, -0.6); ctx.lineTo(0, 5.6); ctx.lineTo(5, -0.6); ctx.fill(); }
  else if (suit === 2) { ctx.arc(0, -3, 2.5, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(-3, 1, 2.5, 0, TAU); ctx.arc(3, 1, 2.5, 0, TAU); ctx.fill(); ctx.fillRect(-0.9, 1, 1.8, 5); }
  else { ctx.arc(-2.4, 1.4, 2.6, 0, TAU); ctx.arc(2.4, 1.4, 2.6, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(-5, 0.6); ctx.lineTo(0, -6); ctx.lineTo(5, 0.6); ctx.fill(); ctx.fillRect(-0.9, 2, 1.8, 4.5); }
  ctx.restore();
}
/** Gold coin (spin = flip phase). */
function drawCoin(ctx, x, y, r, spin, gem) {
  const turn = Math.cos(spin), w = Math.max(0.18, Math.abs(turn)) * r;
  ctx.fillStyle = turn > 0 ? '#ffd23a' : '#e0a81e';
  ctx.beginPath(); ctx.ellipse(x, y, w, r, 0, 0, TAU); ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.16); ctx.strokeStyle = '#8a5a0a'; ctx.stroke();
  if (w > r * 0.45) {
    ctx.fillStyle = '#fff4b0'; ctx.beginPath(); ctx.ellipse(x - w * 0.22, y - r * 0.25, w * 0.3, r * 0.26, 0, 0, TAU); ctx.fill();
    if (gem) { ctx.fillStyle = gem; ctx.beginPath(); ctx.ellipse(x + w * 0.05, y + r * 0.05, w * 0.3, r * 0.32, 0, 0, TAU); ctx.fill(); }
  }
}
/** Tea leaf. */
function drawLeaf(ctx, x, y, s, rot, col, alpha = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s); ctx.globalAlpha *= alpha;
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(-8, 0); ctx.quadraticCurveTo(0, -5.5, 8, 0); ctx.quadraticCurveTo(0, 5.5, -8, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,225,0.7)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.stroke();
  ctx.restore();
}
/** Hana's open steel fan (pivot at the origin). */
function drawFan(ctx, x, y, s, rot, F) {
  const a0 = -1.2, a1 = 1.2, R = 24, r0 = 4;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.fillStyle = '#f6eed6';
  ctx.beginPath(); ctx.arc(0, 0, R, a0, a1); ctx.arc(0, 0, r0, a1, a0, true); ctx.closePath(); ctx.fill();
  ctx.lineWidth = 1.6; ctx.strokeStyle = '#2a3a22'; ctx.stroke();
  ctx.strokeStyle = rgba(F.main, 0.95); ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, R * 0.68, a0 + 0.06, a1 - 0.06); ctx.stroke();
  ctx.strokeStyle = '#6a4a30'; ctx.lineWidth = 1.1;
  for (let i = 0; i <= 6; i++) { const a = a0 + (a1 - a0) * i / 6; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R); ctx.stroke(); }
  ctx.strokeStyle = '#e8f0f8'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(0, 0, R - 1, a0, a1); ctx.stroke();
  ctx.fillStyle = F.alt || '#ffd88a'; ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, TAU); ctx.fill();
  ctx.restore();
}
/** Paper lantern hanging at (x, y). */
function drawLantern(ctx, x, y, s, t, F, alpha = 1) {
  ctx.save(); ctx.globalAlpha *= alpha;
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, x, y, 46 * s, '#ffb04a', 0.55 + 0.1 * Math.sin(t * 6));
  ctx.globalCompositeOperation = 'source-over';
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = 'rgba(60,30,10,0.7)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, -30); ctx.stroke();
  ctx.fillStyle = '#ff6a3a'; ctx.beginPath(); ctx.ellipse(0, 0, 11, 14, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,224,150,0.85)'; ctx.beginPath(); ctx.ellipse(-1.5, -1, 7, 10, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(150,40,20,0.75)'; ctx.lineWidth = 1;
  for (const k of [-0.55, 0, 0.55]) { ctx.beginPath(); ctx.ellipse(0, 0, 11 * Math.abs(k) + 0.5, 14, 0, -Math.PI / 2, Math.PI / 2, k < 0); ctx.stroke(); }
  ctx.fillStyle = '#3a2010'; ctx.fillRect(-6, -16, 12, 3.4); ctx.fillRect(-6, 12.6, 12, 3.4);
  ctx.strokeStyle = F.alt || '#ffd88a'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(Math.sin(t * 3) * 2, 24); ctx.stroke();
  ctx.restore();
}
/** Swallow seen from above, nose along +x after rotate(ang); flap = wing phase. */
function drawSwallow(ctx, x, y, ang, flap, s, F, alpha) {
  const w = Math.sin(flap);
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s); ctx.globalAlpha *= alpha;
  // wings (swept back, flapping span)
  for (const side of [-1, 1]) {
    const span = 17 + 6 * w;
    ctx.fillStyle = F.dark;
    ctx.beginPath(); ctx.moveTo(4, 0); ctx.quadraticCurveTo(-2, side * span * 0.6, -14, side * span); ctx.quadraticCurveTo(-6, side * span * 0.35, -6, side * 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(F.alt, 0.9); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(4, 0); ctx.quadraticCurveTo(-2, side * span * 0.6, -14, side * span); ctx.stroke();
  }
  // forked tail
  ctx.fillStyle = F.main;
  ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(-22, -7); ctx.lineTo(-11, 0); ctx.lineTo(-22, 7); ctx.lineTo(-6, 2); ctx.closePath(); ctx.fill();
  // body + head + belly
  ctx.fillStyle = F.main; ctx.beginPath(); ctx.ellipse(0, 0, 10, 4.6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = F.core; ctx.beginPath(); ctx.ellipse(1, 0, 6, 2.2, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = F.dark; ctx.beginPath(); ctx.arc(8, 0, 3.6, 0, TAU); ctx.fill();
  ctx.fillStyle = F.alt; ctx.beginPath(); ctx.moveTo(11, -1.3); ctx.lineTo(15, 0); ctx.lineTo(11, 1.3); ctx.fill();
  ctx.restore();
}
/** Golden crescent blade opening along +x after rotate(rot). */
function drawCrescent(ctx, x, y, R, rot, F, alpha = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha *= alpha;
  const path = () => { ctx.beginPath(); ctx.arc(0, 0, R, 1.164, 5.119); ctx.arc(0.45 * R, 0, 0.92 * R, 4.653, 1.63, true); ctx.closePath(); };
  path(); ctx.fillStyle = F.main; ctx.fill();
  ctx.lineWidth = Math.max(1.5, R * 0.1); ctx.strokeStyle = F.dark; ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(F.core, 0.9); ctx.lineWidth = Math.max(1, R * 0.08);
  ctx.beginPath(); ctx.arc(0, 0, R * 0.86, 2.0, 4.28); ctx.stroke();
  ctx.restore();
}
/** Four-point star flash (crit / pin / silver hits). */
function starFlash(world, x, y, col, size = 1, dur = 0.28) {
  return spawnEffect(world, { x, y: y + 300, life: dur, topLayer: true, render(e, ctx) {
    const k = e.t / dur, a = 1 - k, r = 44 * size * (0.5 + 0.7 * easeOutCubic(k));
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, r * 1.1, col, 0.7 * a);
    ctx.fillStyle = rgba('#ffffff', 0.95 * a); starPath(ctx, x, y, r, 0.12, 4, 0); ctx.fill();
    ctx.fillStyle = rgba(col, 0.8 * a); starPath(ctx, x, y, r * 0.6, 0.18, 4, Math.PI / 4); ctx.fill();
    ctx.restore();
  } });
}
/** Ground streak between two points (dash trails), fading. */
function streakFx(world, x1, y1, x2, y2, col, core, w, dur) {
  return spawnEffect(world, { x: (x1 + x2) / 2, y: Math.min(y1, y2) - 4, life: dur, render(e, ctx) {
    const k = e.t / dur, a = 1 - k;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(col, 0.32 * a); ctx.lineWidth = w * (1 - k * 0.5);
    ctx.beginPath(); ctx.moveTo(x1, y1 - 40); ctx.lineTo(x2, y2 - 40); ctx.stroke();
    ctx.strokeStyle = rgba(core, 0.8 * a); ctx.lineWidth = w * 0.18;
    ctx.beginPath(); ctx.moveTo(x1, y1 - 40); ctx.lineTo(x2, y2 - 40); ctx.stroke();
    ctx.restore();
  } });
}
/** Firework burst (Alex): radial streak rays + glow, drooping. */
function firework(world, x, y, col, size, delay = 0) {
  const life = 0.85;
  return spawnEffect(world, { x, y: y + 900, life: life + delay, topLayer: true, data: { boom: false }, update(e, w) {
    if (!e.data.boom && e.t >= delay) {
      e.data.boom = true;
      w.particles.burst('spark', x, y, 10, { colors: [col, '#ffffff'], speed: 1.3 * size });
      w.fx.light(x, y, 260 * size, col, 0.35, 0.8);
      sfx(w, 'explosion', x, { pitch: 2.6 + Math.random() * 0.4, vol: 0.18 });
    }
  }, render(e, ctx) {
    const t = e.t - delay;
    if (t < 0) return;
    const k = t / life, g = easeOutCubic(k), a = 1 - k, n = 16;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    glow(ctx, x, y, 70 * size * (0.4 + g), col, 0.7 * a);
    for (let i = 0; i < n; i++) {
      const an = (i * TAU) / n + size, r1 = 110 * size * g, r0 = r1 * 0.5, droop = 46 * k * k;
      const ex = x + Math.cos(an) * r1, ey = y + Math.sin(an) * r1 + droop;
      ctx.strokeStyle = rgba(i % 2 ? col : '#ffffff', 0.85 * a); ctx.lineWidth = 3 * size * a + 1;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(an) * r0, y + Math.sin(an) * r0 + droop * 0.5); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.fillStyle = rgba('#ffffff', a); ctx.beginPath(); ctx.arc(ex, ey, 2.4 * size, 0, TAU); ctx.fill();
    }
    ctx.restore();
  } });
}

// ================================================================== hero pips (Kitty coins / Zahra rhythm) + coins
/** One effect per hero that ticks the coin / rhythm timers and draws the stacks orbiting the hero's waist. */
function pips(world, p) {
  if (p._v8pips && !p._v8pips.dead) return;
  const F = p.hero.fx;
  const eff = p._v8pips = spawnEffect(world, { x: p.x, y: p.y, life: 1e6, data: { idle: 0 }, update(e, w, dt) {
    if (p.out || p.dead) { e.t = e.life; return; }
    e.x = p.x; e.y = p.y + 2;
    const k = p._kitCoins; if (k && k.t > 0) { k.t -= dt; if (k.t <= 0) k.n = 0; }
    const r = p._zRhythm; if (r && r.t > 0) { r.t -= dt; if (r.t <= 0) r.n = 0; }
    const any = coins(p) > 0 || (r && r.t > 0 && r.n > 0);
    e.data.idle = any ? 0 : e.data.idle + dt;
    if (e.data.idle > 0.4) e.t = e.life;
  }, render(e, ctx) {
    if (gone(p)) return;
    const n = coins(p), r = p._zRhythm, rn = r && r.t > 0 ? r.n : 0, cnt = n || rn;
    if (!cnt) return;
    const cy = p.y - p.height * 0.32 - hopOf(p), T = e.t;
    ctx.save();
    for (let i = 0; i < cnt; i++) {
      const a = T * 3 + (i * TAU) / cnt, px = p.x + Math.cos(a) * 44, py = cy + Math.sin(a) * 13;
      if (Math.sin(a) < 0) ctx.globalAlpha = 0.75; else ctx.globalAlpha = 1;
      if (n) drawCoin(ctx, px, py, 6.5, T * 7 + i, null);
      else {
        // rhythm bell: small golden bell with a turquoise clapper
        ctx.fillStyle = F.main; ctx.strokeStyle = F.dark; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(px - 5, py + 3); ctx.quadraticCurveTo(px - 5, py - 6, px, py - 7); ctx.quadraticCurveTo(px + 5, py - 6, px + 5, py + 3); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = F.alt; ctx.beginPath(); ctx.arc(px, py + 4, 1.8, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, p.x, cy, 50 + cnt * 6, F.main, 0.12 + cnt * 0.03);
    ctx.restore();
  }, end() { if (p._v8pips === eff) p._v8pips = null; } });
}
/** A coin flies from a monster to Kitty (cosmetic). */
function coinFly(world, x, y, p) {
  const life = 0.38, x0 = x, y0 = y;
  return spawnEffect(world, { x, y: y + 200, life, topLayer: true, render(e, ctx) {
    const k = e.t / life, g = easeOutCubic(k);
    const tx = p.x, ty = p.y - p.height * 0.55;
    const cx = x0 + (tx - x0) * g, cy = y0 + (ty - y0) * g - Math.sin(k * Math.PI) * 70;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, cx, cy, 22, '#ffd23a', 0.8); ctx.restore();
    drawCoin(ctx, cx, cy, 8, e.t * 22, null);
  }, update(e, w) {
    if (e.t + 1 / 60 >= life && !e.data.done) {
      e.data.done = true;
      w.particles.burst('spark', p.x, p.y - p.height * 0.55, 4, { colors: ['#ffd23a', '#fff6c0'], speed: 0.6 });
    }
  } });
}
function stealCoin(world, p, t) {
  const T = p.hero.trait || {};
  const k = p._kitCoins || (p._kitCoins = { n: 0, t: 0 });
  const before = coins(p);
  k.n = Math.min(T.max || 6, before + 1); k.t = T.dur || 8;
  coinFly(world, t.x, midY(t), p);
  if (k.n > before) sfx(world, 'pickup', p.x, { pitch: 1.7 + k.n * 0.08, vol: 0.32 });
  pips(world, p);
}
/** Physical gold coins bursting out of a point (simple ballistics, cosmetic). */
function coinFountain(world, x, y, n, power) {
  const cs = [];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, sp = (120 + Math.random() * 260) * power;
    cs.push({ x, y, z: 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7, vz: 300 + Math.random() * 420 * power, s: 0.7 + Math.random() * 0.5, ph: Math.random() * TAU, rest: false });
  }
  const life = 1.3;
  return spawnEffect(world, { x, y, life, sortBias: 30, update(e, w, dt) {
    for (const c of cs) {
      if (c.rest) continue;
      c.vz -= 1500 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
      if (c.z <= 0) { c.z = 0; if (Math.abs(c.vz) > 160) { c.vz = -c.vz * 0.35; c.vx *= 0.5; c.vy *= 0.5; } else c.rest = true; }
    }
  }, render(e, ctx) {
    const k = e.t / life, a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    ctx.save(); ctx.globalAlpha *= a;
    for (const c of cs) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(c.x, c.y, 7 * c.s, 2.5 * c.s, 0, 0, TAU); ctx.fill();
      drawCoin(ctx, c.x, c.y - c.z - 7, 8 * c.s, e.t * 18 + c.ph, null);
    }
    ctx.restore();
  } });
}

// ================================================================== Alex's poison (own DoT)
function toxicSplash(world, x, y, F, size = 1) {
  impactFx(world, x, y, F.alt, 0.8 * size);
  world.particles.burst('spark', x, y, Math.round(4 + 3 * size), { colors: [F.alt, '#d8ff9a', '#ffffff'], speed: 0.8 });
  world.particles.burst('void', x, y, 3, { colors: [F.alt, '#9aff6a'], r: 10 });
}
/** Add a poison stack (b = Alex skill stats {poisonDps, poisonDur, maxStacks}). */
function poison(world, p, t, b, F) {
  if (!foe(t)) return;
  addEffect(t, 'poison', p);   // ONE status system: POISON levels (game/effects.js)
  let s = t._v8poison;
  if (s && s.t > 0) {
    s.stacks = Math.min(b.maxStacks || 3, s.stacks + 1); s.t = Math.max(s.t, b.poisonDur); s.dps = Math.max(s.dps, b.poisonDps); s.src = p; s.pop = 0.3;
    return;
  }
  s = t._v8poison = { stacks: 1, t: b.poisonDur, dps: b.poisonDps, src: p, acc: 0, tick: 0, pop: 0.3 };
  spawnEffect(world, { x: t.x, y: t.y + 1, life: 1e6, update(e, w, dt) {
    if (!foe(t) || s.t <= 0 || t._v8poison !== s) { s.t = 0; e.t = e.life; return; }
    e.x = t.x; e.y = t.y + 1;
    s.t -= dt; s.pop = Math.max(0, s.pop - dt);
    s.acc += s.dps * s.stacks * dt; s.tick += dt;
    if (s.tick >= TN('jinx', 'skill', 'poisonTick')) {
      s.tick -= TN('jinx', 'skill', 'poisonTick');
      const d = Math.floor(s.acc);
      if (d > 0) s.acc -= d;  // the damage = the stacking POISON effect (game/effects.js)
    }
    if (Math.random() < dt * (3 + 2 * s.stacks)) w.particles.emit('void', t.x + (Math.random() - 0.5) * (t.r || 24) * 1.6, t.y - (t.height || 80) * Math.random() * 0.8, { n: 1, colors: [F.alt, '#c8ff8a', '#5ad83a'], size: 0.8 });
  }, render(e, ctx) {
    const h = (t.height || 80) * (t.scaleK || 1), R = t.r || 24, n = s.stacks;
    const fade = Math.min(1, s.t * 2);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, t.x, t.y - h * 0.4, R * 1.5 + 10 * n, F.alt, (0.16 + 0.07 * n) * fade);
    ctx.lineWidth = 2;
    for (let i = 0; i < 3 + n * 2; i++) {
      const ph = (e.t * 0.8 + i * 0.37) % 1;
      const bx = t.x + Math.sin(i * 2.3 + e.t * 1.7) * R * 0.9, by = t.y - h * (0.12 + ph * 0.85);
      ctx.strokeStyle = rgba(i % 2 ? F.alt : '#d8ff9a', 0.75 * (1 - ph) * fade);
      ctx.beginPath(); ctx.arc(bx, by, 2 + 3.5 * ph, 0, TAU); ctx.stroke();
    }
    ctx.restore();
    // stack drops beside the shoulder
    const pop = 1 + s.pop * 1.2;
    for (let i = 0; i < n; i++) {
      const dx = t.x + R + 10, dy = t.y - h * 0.62 - i * 15;
      ctx.save(); ctx.translate(dx, dy); ctx.scale(pop, pop); ctx.globalAlpha *= fade;
      ctx.fillStyle = F.alt; ctx.strokeStyle = '#1a3a10'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -7); ctx.quadraticCurveTo(5.5, 0, 0, 5.5); ctx.quadraticCurveTo(-5.5, 0, 0, -7); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(-1.4, 0.5, 1.3, 0, TAU); ctx.fill();
      ctx.restore();
    }
  } });
}

// ================================================================== projectile looks
class ThiefProj extends HeroProjectile {
  constructor(o) {
    super(o);
    this.look = o.look || 'orb';
    this.palette = o.palette || {};
    this.hurtOpts = o.hurtOpts || null;
    this.crit = o.crit;
    this.suit = (Math.random() * 4) | 0;
  }
  hitTarget(world, t) {
    if (this.dmg > 0) hurt(world, this.source, t, this.dmg, Object.assign({ knockback: this.knockback, kx: this.vx, ky: this.vy, crit: this.crit }, this.hurtOpts || {}));
    if (this.onHit) this.onHit(world, t, this);
    if (this.pierce > 0) { this.pierce--; return; }
    this.expire(world);
  }
  render(ctx, world) {
    if (this.delay > 0) return;
    if (this.look === 'card' || this.look === 'pcard') this._card(ctx, world);   // pcard = Alex's poison card (skill)
    else if (this.look === 'pdagger') this._pdagger(ctx, world);
    else if (this.look === 'bolt') this._bolt(ctx);
    else if (this.look === 'dart') this._dart(ctx, world);
    else super.render(ctx, world);
  }
  _streak(ctx, col, w, al) {
    let px = this.x, py = this.y - this.z;
    ctx.lineCap = 'round';
    this._trail((tx, ty, k) => {
      ctx.strokeStyle = rgba(col, al * k); ctx.lineWidth = w * k + 1;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
      px = tx; py = ty;
    });
  }
  _card(ctx, world) {
    const x = this.x, y = this.y - this.z, s = this.size, F = this.palette;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const venom = this.look === 'pcard';   // poison card: green venom trail + glow, dripping venom
    this._trail((tx, ty, k, i) => {
      if (i % 2) return;
      ctx.fillStyle = rgba(venom ? (i < 4 ? '#c8ff8a' : F.alt) : i < 4 ? F.gold : F.main, 0.7 * k);
      starPath(ctx, tx, ty, (3 + 4 * k) * s, 0.35, 4, this.age * 6 + i); ctx.fill();
    });
    glow(ctx, x, y, 32 * s, venom ? F.alt : F.main, 0.8);
    ctx.restore();
    if (venom && Math.random() < 0.35) world.particles.emit('void', this.x, y + 4, { n: 1, size: 0.6, speed: 0.15, colors: [F.alt, '#c8ff8a'] });
    ctx.save(); ctx.translate(x, y); ctx.rotate(this.age * 15 + this.seed);
    ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(this.age * 7 + this.seed)));
    drawCard(ctx, s, this.suit, F);
    ctx.restore();
    if (Math.random() < 0.25) world.particles.emit('spark', this.x, y, { n: 1, size: 0.5, speed: 0.2, colors: [F.gold, F.main, '#ffffff'] });
  }
  _pdagger(ctx, world) {
    const x = this.x, y = this.y - this.z, s = this.size, F = this.palette;
    const a = Math.atan2(this.vy, this.vx);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    this._streak(ctx, F.alt, 9 * s, 0.4);
    glow(ctx, x, y, 34 * s, F.alt, 0.75);
    ctx.restore();
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s);
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#eafff0'; ctx.strokeStyle = '#1a4010'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(-3, -4); ctx.lineTo(-3, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = rgba(F.alt, 0.85);
    ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(-3, 4); ctx.lineTo(-3, 0.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = F.gold || '#ffd23a'; ctx.fillRect(-5.5, -6, 3, 12);
    ctx.fillStyle = F.main; ctx.fillRect(-13, -2, 8, 4);
    ctx.fillStyle = F.gold || '#ffd23a'; ctx.beginPath(); ctx.arc(-14, 0, 2.4, 0, TAU); ctx.fill();
    // venom drop hanging under the blade
    const dp = (this.age * 3 + this.seed) % 1;
    ctx.fillStyle = rgba(F.alt, 1 - dp); ctx.beginPath(); ctx.arc(6 - dp * 6, 4 + dp * 9, 2.2, 0, TAU); ctx.fill();
    ctx.restore();
    if (Math.random() < 0.35) world.particles.emit('void', this.x, y + 4, { n: 1, size: 0.6, speed: 0.15, colors: [F.alt, '#c8ff8a'] });
  }
  _bolt(ctx) {
    const x = this.x, y = this.y - this.z, s = this.size, F = this.palette;
    const a = Math.atan2(this.vy, this.vx), ca = Math.cos(a), sa = Math.sin(a);
    const len = Math.min(this.age * this.speed, 150 * s);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    const line = (k, w, col, al) => { ctx.strokeStyle = rgba(col, al); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x - ca * len * k, y - sa * len * k); ctx.lineTo(x, y); ctx.stroke(); };
    line(1, 9 * s, F.alt, 0.16); line(0.7, 4 * s, F.main, 0.5); line(0.4, 1.6 * s, '#ffffff', 0.9);
    glow(ctx, x, y, 22 * s, F.main, 0.8);
    ctx.restore();
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s);
    ctx.strokeStyle = '#2a1a14'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(8, 0); ctx.stroke();
    ctx.fillStyle = '#eef3ff'; ctx.strokeStyle = '#2a2a3a'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(7, -4.5); ctx.lineTo(7, 4.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = F.alt; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-22, -5); ctx.lineTo(-19, 0); ctx.lineTo(-22, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  _dart(ctx, world) {
    const x = this.x, y = this.y - this.z, s = this.size, F = this.palette;
    const a = Math.atan2(this.vy, this.vx);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    this._streak(ctx, this.crit ? F.alt : F.main, 7 * s, 0.45);
    glow(ctx, x, y, (this.crit ? 34 : 24) * s, this.crit ? F.alt : F.main, 0.75);
    ctx.restore();
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s);
    // forked swallow-tail ribbon
    const fl = Math.sin(this.age * 40 + this.seed) * 2;
    ctx.fillStyle = F.main;
    ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-17, -5 + fl); ctx.lineTo(-10, 0); ctx.lineTo(-17, 5 - fl); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = F.dark; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(9, 0); ctx.stroke();
    ctx.fillStyle = '#eafff4'; ctx.strokeStyle = F.dark; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(7, -3); ctx.lineTo(7, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = F.alt; ctx.beginPath(); ctx.arc(-5, 0, 2, 0, TAU); ctx.fill();
    ctx.restore();
    if (Math.random() < 0.2) world.particles.emit('spark', this.x, y, { n: 1, size: 0.45, speed: 0.2, colors: [F.main, F.alt] });
  }
}
function shoot(world, p, a, o) {
  const m = handPos(p, a);
  return world.add(new ThiefProj(Object.assign({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, palette: p.hero.fx, color: p.hero.fx.main, kind: 'phys' }, o)));
}

// ================================================================== Alex: Grand Finale
/** Jack-in-the-box: purple/gold box, open lid, spring with the jester head `up` px above the box. */
function drawJackBox(ctx, x, y, s, up, t, F, alpha) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.globalAlpha *= alpha;
  const W = 26, H = 40;
  // spring + head (behind the front face's top edge)
  if (up > 2) {
    const top = -H - up, segs = 7;
    ctx.strokeStyle = '#c8c8d0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -H);
    for (let i = 1; i <= segs; i++) ctx.lineTo((i % 2 ? 9 : -9) * (1 - i / (segs + 3)), -H - (up * i) / segs);
    ctx.stroke();
    const sway = Math.sin(t * 9) * 0.18 * Math.min(1, up / 40);
    ctx.save(); ctx.translate(0, top); ctx.rotate(sway);
    // hat: two floppy points with bells
    for (const side of [-1, 1]) {
      ctx.fillStyle = side < 0 ? F.main : F.gold;
      ctx.beginPath(); ctx.moveTo(-12 * side * -1, -10); ctx.quadraticCurveTo(side * 22, -40, side * 30, -18); ctx.lineTo(side * 4, -14); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#2a1030'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = side < 0 ? F.gold : F.main; ctx.beginPath(); ctx.arc(side * 30, -16, 4.5, 0, TAU); ctx.fill(); ctx.stroke();
    }
    // face
    ctx.fillStyle = '#fff6ec'; ctx.strokeStyle = '#2a1030'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2a1030'; ctx.beginPath(); ctx.arc(-5, -3, 2, 0, TAU); ctx.arc(5, -3, 2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ff3a4a'; ctx.beginPath(); ctx.arc(0, 2, 3.4, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2a1030'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 4, 8, 0.25, Math.PI - 0.25); ctx.stroke();
    // ruff collar
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = F.main; ctx.lineWidth = 1.5;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(i * 6, 16, 5, 0, TAU); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }
  // box: top face, front face with harlequin diamonds, open lid
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#5a2a80'; ctx.strokeStyle = '#1a0828'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-W, -H); ctx.lineTo(-W + 10, -H - 10); ctx.lineTo(W + 10, -H - 10); ctx.lineTo(W, -H); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3a1858';
  ctx.beginPath(); ctx.moveTo(W, -H); ctx.lineTo(W + 10, -H - 10); ctx.lineTo(W + 10, -10); ctx.lineTo(W, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = F.main; ctx.fillRect(-W, -H, W * 2, H); ctx.strokeRect(-W, -H, W * 2, H);
  ctx.fillStyle = F.gold;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
    if ((i + j) % 2) continue;
    const cx = -W + 9 + i * 17, cy = -H + 10 + j * 20;
    ctx.beginPath(); ctx.moveTo(cx, cy - 9); ctx.lineTo(cx + 8, cy); ctx.lineTo(cx, cy + 9); ctx.lineTo(cx - 8, cy); ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = '#1a0828'; ctx.strokeRect(-W, -H, W * 2, H);
  if (up > 2) {
    ctx.fillStyle = '#6a3a90';
    ctx.beginPath(); ctx.moveTo(-W + 10, -H - 10); ctx.lineTo(W + 10, -H - 10); ctx.lineTo(W + 4, -H - 44); ctx.lineTo(-W + 4, -H - 44); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // crank
  ctx.strokeStyle = '#c8c8d0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W + 6, -22); ctx.lineTo(W + 16, -22 + Math.sin(t * 8) * 6); ctx.stroke();
  ctx.restore();
}
function grandFinale(world, p, x, y, b, F) {
  const R = b.r, life = b.pop + b.dur + 0.9, endT = b.pop + b.dur;
  const cards = [];
  for (let i = 0; i < 34; i++) cards.push({ a: Math.random() * TAU, sp: 2.2 + Math.random() * 1.6, rr: 0.3 + 0.68 * Math.random(), h: 18 + Math.random() * 150, suit: i % 4, ph: Math.random() * TAU, s: 1.2 + Math.random() * 0.7 });
  const cols = [F.main, F.gold, F.alt, F.red, '#7ad8ff'];
  const src = world.addLightSource ? world.addLightSource({ x, y, r: R, life, visual: false, color: F.main }) : null;
  world.fx.telegraphCircle(x, y, R, b.pop, { color: F.main, team: 'player', alpha: 0.7 });
  sfx(world, 'dash', x, { pitch: 0.7, vol: 0.5 });
  const dosed = new Set();   // the cyclone poisons each monster once
  return spawnEffect(world, { x, y, life, data: { tick: TN('jinx', 'ult', 'firstTick'), n: 0, popped: false, boom: false, sp: 0 }, update(e, w, dt) {
    const d = e.data, t = e.t;
    if (!d.popped && t >= b.pop) {
      d.popped = true;
      w.particles.burst('confetti', x, y - 60, 30, { colors: cols });
      w.fx.ring(x, y, 20, R * 1.1, F.main, 0.4, 10);
      w.fx.ring(x, y, 10, R * 0.7, F.gold, 0.32, 6);
      w.fx.light(x, y - 60, R * 2.6, F.main, 0.4, 1);
      w.shake(6, 0.2);
      sfx(w, 'explosion', x, { pitch: 2.1, vol: 0.4 }); sfx(w, 'lute', x, { pitch: 1.5, vol: 0.5 });
    }
    if (d.popped && t < endT) {
      for (const m of w.enemies) {
        if (!foe(m) || m.boss) continue;
        const dx = x - m.x, dy = y - m.y, dd = Math.hypot(dx, dy);
        if (dd < R + TN('jinx', 'ult', 'pullPad') && dd > TN('jinx', 'ult', 'pullMinDist')) { const k = b.pull * dt * (m.elite ? TN('jinx', 'ult', 'elitePullMul') : 1); m.x += (dx / dd) * k; m.y += (dy / dd) * k; }
      }
      d.tick -= dt;
      if (d.tick <= 0) {
        d.tick += b.tick; d.n++;
        const hs = circle(w, p, x, y, R, b.dmg, { isUlt: true, noFx: true, color: F.main, flash: 0.06 });
        for (const m of hs) {
          if (!dosed.has(m)) { dosed.add(m); poison(w, p, m, S(p).skill, F); }
          if (Math.random() < 0.5) w.particles.emit('spark', m.x, midY(m), { n: 2, colors: [F.main, F.gold, '#ffffff'] });
        }
        sfx(w, 'slash', x, { pitch: 2.1 + Math.random() * 0.4, vol: 0.16 });
      }
      d.sp -= dt;
      if (d.sp <= 0) { d.sp = 0.09; w.particles.emit('confetti', x + (Math.random() - 0.5) * R, y - 140 - Math.random() * 60, { n: 1, colors: cols }); }
    }
    if (!d.boom && t >= endT) {
      d.boom = true;
      const hs = circle(w, p, x, y, b.finaleR, b.finaleDmg, { isUlt: true, heavy: true, stun: b.stun, knockback: TN('jinx', 'ult', 'finaleKnockback'), color: F.gold });
      for (const m of hs) w.particles.burst('hit', m.x, midY(m), 6, { colors: [F.gold, '#ffffff', F.main], speed: 1.2 });
      w.fx.flashScreen('#ffe8ff', 0.25, 0.3);
      w.fx.ring(x, y, 20, b.finaleR * 1.15, F.gold, 0.5, 14);
      w.fx.ring(x, y, 10, b.finaleR * 0.8, F.main, 0.42, 8);
      w.fx.ring(x, y, 30, b.finaleR * 1.4, F.alt, 0.6, 4);
      w.fx.light(x, y - 80, b.finaleR * 3, F.gold, 0.6, 1);
      w.particles.burst('confetti', x, y - 80, 40, { colors: cols });
      w.particles.burst('holy', x, y - 60, 16, { colors: [F.gold, '#ffffff', F.main], r: R * 0.5, speed: 1.4 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + Math.random() * 0.4, dd = R * (0.35 + Math.random() * 0.5);
        firework(w, x + Math.cos(a) * dd, y - 170 - Math.random() * 120 + Math.sin(a) * dd * 0.3, cols[i % cols.length], 0.8 + Math.random() * 0.5, i * 0.07);
      }
      w.shake(12, 0.4); w.hitstop(0.05);
      w.fx.sticker(x, y - 260, 'TA-DA!', F.gold);
      sfx(w, 'explosion', x, { pitch: 1.3, vol: 0.8 }); sfx(w, 'blessing', x, { pitch: 1.2, vol: 0.6 });
    }
  }, ground(e, ctx) {
    const t = e.t, k = Math.min(1, t / 0.3) * Math.min(1, (life - t) / 0.5);
    if (k <= 0) return;
    const on = t >= b.pop && t < endT ? 1 : 0.5;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 8, x, y, R);
    g.addColorStop(0, rgba(F.gold, 0.32 * k * on)); g.addColorStop(0.55, rgba(F.main, 0.2 * k)); g.addColorStop(1, rgba(F.main, 0.05 * k));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
    // harlequin diamond ring + suit runes
    for (let i = 0; i < 16; i++) {
      const a = t * 0.9 + (i * TAU) / 16, px = x + Math.cos(a) * R * 0.86, py = y + Math.sin(a) * R * 0.86;
      ctx.fillStyle = rgba(i % 2 ? F.gold : F.main, 0.7 * k);
      ctx.beginPath(); ctx.moveTo(px, py - 9); ctx.lineTo(px + 6, py); ctx.lineTo(px, py + 9); ctx.lineTo(px - 6, py); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = rgba(F.alt, 0.55 * k); ctx.lineWidth = 3;
    for (let s = 0; s < 6; s++) { const a0 = -t * 1.4 + (s * TAU) / 6; ctx.beginPath(); ctx.arc(x, y, R * 0.55, a0, a0 + 0.7); ctx.stroke(); }
    ctx.restore();
    zoneDisc(ctx, x, y, R, F.main, 0.8 * k, 5);
  }, top(e, ctx) {
    const t = e.t;
    // the jack-in-the-box: drops from the sky, pops open, bobs on its spring (drawn over the crowd so it reads)
    {
      const land = Math.min(1, t / (b.pop * 0.6)), drop = (1 - easeOutCubic(land)) * 420;
      const up = t < b.pop ? 0 : t < endT ? 64 * easeOutBack(Math.min(1, (t - b.pop) / 0.25)) + Math.sin(t * 7) * 7 : 64 * Math.max(0, 1 - (t - endT) / 0.3);
      const alpha = Math.min(1, (life - t) / 0.4);
      drawShadow(ctx, x, y + 4, 52, 16, 0.4 * alpha);
      drawJackBox(ctx, x, y - drop, 1.7, up, t, F, alpha);
    }
    if (t < b.pop - 0.1) return;
    const k = Math.min(1, (t - b.pop + 0.1) / 0.3) * Math.min(1, (endT + 0.25 - t) / 0.35);
    if (k > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      // two sweeping spotlights from the sky
      for (const side of [-1, 1]) {
        const sw = Math.sin(t * 1.6 + side) * R * 0.5, bx = x + sw, tx = x + side * 520;
        const grd = ctx.createLinearGradient(tx, y - 900, bx, y);
        grd.addColorStop(0, rgba('#ffffff', 0)); grd.addColorStop(1, rgba(side < 0 ? F.gold : F.main, 0.22 * k));
        ctx.fillStyle = grd;
        ctx.beginPath(); ctx.moveTo(tx - 30, y - 900); ctx.lineTo(tx + 30, y - 900); ctx.lineTo(bx + 120, y); ctx.lineTo(bx - 120, y); ctx.closePath(); ctx.fill();
      }
      // swirling column glow
      softColumn(ctx, x, y - 330, y - 90, R * 0.55, F.gold, F.main, 0.16 * k);
      ctx.restore();
      // card cyclone: wider and faster at the top
      for (const c of cards) {
        const hk = c.h / 170, ang = c.a + t * c.sp * (1 + hk * 0.6);
        const rr = R * (0.25 + c.rr * 0.7) * (0.75 + 0.4 * hk);
        const cx = x + Math.cos(ang) * rr, cy = y + Math.sin(ang) * rr * 0.45 - c.h - 20;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, cx, cy, 24, cols[c.suit], 0.5 * k); ctx.restore();
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang * 1.5 + c.ph); ctx.scale(1, 0.4 + 0.6 * Math.abs(Math.sin(ang + c.ph))); ctx.globalAlpha *= k;
        drawCard(ctx, c.s, c.suit, F);
        ctx.restore();
      }
    }
  }, lights(e, L) {
    const k = Math.min(1, (life - e.t) / 0.5);
    L.add(x, y - 80, R * 1.6, { color: F.main, intensity: 0.75 * k, glow: 0.4 });
  }, end(e, w) { if (src && w.removeLightSource) w.removeLightSource(src); } });
}

// ================================================================== Vesper
function stakeShot(world, p, a, b, F) {
  const m = handPos(p, a), ca = Math.cos(a), sa = Math.sin(a);
  const x0 = m.x, y0 = m.y, z = m.z, life = b.range / b.speed + 0.16, hits = new Set();
  let pinned = false;
  muzzleFx(world, x0 + ca * 22, y0 - z + sa * 6, a, F.main, 1.1);
  world.particles.burst('spark', x0 + ca * 20, y0 - z, 8, { colors: [F.main, '#ffffff', F.alt], speed: 1.2 });
  return spawnEffect(world, { x: x0, y: y0, life, topLayer: true, data: { px: x0, py: y0, sp: 0 }, update(e, w, dt) {
    const d = e.data, k = Math.min(b.range, b.speed * e.t), nx = x0 + ca * k, ny = y0 + sa * k;
    if (e.t * b.speed <= b.range + 1) {
      const hs = lineHit(w, p, d.px, d.py, nx, ny, b.width, b.dmg, { exclude: hits, knockback: b.knockback, isSkill: true, heavy: !pinned, color: F.main });
      for (const t of hs) {
        starFlash(w, t.x, midY(t), F.main, 0.9);
        w.particles.burst('hit', t.x, midY(t), 6, { colors: [F.main, '#ffffff', F.alt], speed: 1.1 });
        if (!pinned) { pinned = true; pinFx(w, t, b.stun, F); }
      }
      if (hs.length) w.camera.kick(ca, sa, 4);
    }
    d.px = nx; d.py = ny; e.x = nx; e.y = ny;
    d.sp -= dt;
    if (d.sp <= 0) { d.sp = 0.02; w.particles.emit('spark', nx - ca * 30, ny - z, { n: 1, colors: [F.main, '#ffffff'], speed: 0.3 }); }
  }, render(e, ctx) {
    const k = Math.min(b.range, b.speed * e.t), fade = e.t < life - 0.16 ? 1 : Math.max(0, (life - e.t) / 0.16);
    const hx = x0 + ca * k, hy = y0 + sa * k - z, tail = Math.min(k, 300);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    const ln = (kk, wd, col, al) => { ctx.strokeStyle = rgba(col, al * fade); ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(hx - ca * tail * kk, hy - sa * tail * kk); ctx.lineTo(hx, hy); ctx.stroke(); };
    ln(1, 30, F.alt, 0.12); ln(0.8, 14, F.alt, 0.3); ln(0.6, 6, F.main, 0.7); ln(0.35, 2.4, '#ffffff', 0.95);
    glow(ctx, hx, hy, 60, F.main, 0.7 * fade);
    ctx.restore();
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(a); ctx.globalAlpha *= fade;
    // silver stake: long tapered spike, leather-wrapped grip, pommel ring
    ctx.fillStyle = '#e8eef8'; ctx.strokeStyle = '#2a2a3a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-28, -6); ctx.lineTo(-28, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b8c4d8'; ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-28, 6); ctx.lineTo(-28, 1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4a2a1a'; ctx.fillRect(-48, -5, 20, 10); ctx.strokeRect(-48, -5, 20, 10);
    ctx.strokeStyle = '#8a5a3a'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-46 + i * 5, -5); ctx.lineTo(-43 + i * 5, 5); ctx.stroke(); }
    ctx.fillStyle = F.main; ctx.strokeStyle = '#2a2a3a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(-51, 0, 4, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.restore();
  }, lights(e, L) { L.add(e.data.px, e.data.py - z, 240, { color: F.main, intensity: 0.8, glow: 0.4 }); } });
}
/** The first monster hit by Silver Stake is pinned: stun + a silver stake stuck in the ground at its feet. */
function pinFx(world, t, stun, F) {
  applyStatus(t, { stun });
  world.fx.sticker(t.x, t.y - (t.height || 80) - 70, 'PINNED!', F.main);
  const life = stun + 0.3, ox = t.x - 6, oy = t.y + 6;
  return spawnEffect(world, { x: ox, y: oy, life, update(e) { if (!foe(t)) e.t = Math.max(e.t, e.life - 0.3); }, render(e, ctx) {
    const k = Math.min(1, e.t / 0.06), a = Math.min(1, (life - e.t) / 0.3);
    ctx.save(); ctx.globalAlpha *= a;
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(F.main, 0.5 * (0.6 + 0.4 * Math.sin(e.t * 10))); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(ox, oy, 30, 11, 0, 0, TAU); ctx.stroke();
    glow(ctx, ox, oy - 20, 40, F.main, 0.35);
    ctx.globalCompositeOperation = 'source-over';
    ctx.translate(ox, oy); ctx.rotate(-0.35);
    const len = 52 * k;
    ctx.fillStyle = '#e8eef8'; ctx.strokeStyle = '#2a2a3a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-5, -len); ctx.lineTo(5, -len); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4a2a1a'; ctx.fillRect(-5, -len - 16, 10, 16); ctx.strokeRect(-5, -len - 16, 10, 16);
    ctx.restore();
  } });
}
function silverDawn(world, p, x, y, b, F) {
  const A = b.arm, R = b.r, SQY = 0.62;
  const boomT = b.rain + b.drop + TN('vesper', 'ult', 'boomDelay'), life = boomT + b.glow;
  const slots = [];
  for (let i = 0; i < b.stakes; i++) {
    const arm = i % 4, f = (Math.floor(i / 4) + 1) / Math.ceil(b.stakes / 4);
    const dir = [0, Math.PI / 2, Math.PI, Math.PI * 1.5][arm];
    slots.push({ x: x + Math.cos(dir) * A * f, y: y + Math.sin(dir) * A * f * SQY, t0: (i / b.stakes) * b.rain, done: false, landT: 0 });
  }
  const src = world.addLightSource ? world.addLightSource({ x, y, r: R, life, visual: false, color: F.holy }) : null;
  world.fx.flashScreen('#2a0812', 0.3, 0.3);
  sfx(world, 'holy', x, { pitch: 0.6, vol: 0.6 }); sfx(world, 'boss_roar', x, { pitch: 2.4, vol: 0.2 });
  return spawnEffect(world, { x, y, life, sortBias: -2, data: { boom: false }, update(e, w, dt) {
    const t = e.t;
    for (const s of slots) {
      if (s.done || t < s.t0 + b.drop) continue;
      s.done = true; s.landT = t;
      const hs = circle(w, p, s.x, s.y, b.stakeR, b.stakeDmg, { isUlt: true, knockback: TN('vesper', 'ult', 'stakeKnockback'), color: F.main, silent: Math.random() < 0.5 });
      for (const m of hs) impactFx(w, m.x, midY(m), F.main, 0.8);
      starFlash(w, s.x, s.y - 10, F.main, 0.6, 0.22);
      w.particles.burst('spark', s.x, s.y - 6, 5, { colors: [F.main, '#ffffff', F.alt], speed: 0.9 });
      w.particles.burst('dust', s.x, s.y, 3, { r: 12 });
      w.fx.decal(s.x, s.y, 16, 'rgba(20,10,20,0.4)', 2.5);
      w.shake(2.5, 0.08);
      if (Math.random() < 0.6) sfx(w, 'hit_heavy', s.x, { pitch: 1.6 + Math.random() * 0.4, vol: 0.3 });
    }
    if (!e.data.boom && t >= boomT) {
      e.data.boom = true;
      const hs = circle(w, p, x, y, R, b.dmg, { isUlt: true, heavy: true, stun: b.stun, knockback: TN('vesper', 'ult', 'boomKnockback'), kind: 'holy', color: F.holy });
      for (const m of hs) w.particles.burst('holy', m.x, midY(m), 6, { colors: [F.holy, '#ffffff', F.main], r: 20 });
      w.fx.flashScreen('#fff4d8', 0.3, 0.26);
      w.fx.ring(x, y, 20, R * 1.2, F.holy, 0.5, 16);
      w.fx.ring(x, y, 10, R * 0.8, F.main, 0.4, 8);
      w.fx.ring(x, y, 30, R * 1.5, F.alt, 0.65, 4);
      w.fx.light(x, y - 80, R * 3.2, F.holy, 0.7, 1);
      w.fx.decal(x, y, R * 0.5, 'rgba(30,20,10,0.35)', 3.5);
      w.particles.burst('holy', x, y - 80, 30, { colors: [F.holy, '#ffffff', F.main], r: R * 0.5, speed: 1.6 });
      w.shake(13, 0.45); w.hitstop(0.05);
      sfx(w, 'explosion', x, { pitch: 0.9, vol: 0.8 }); sfx(w, 'holy', x, { pitch: 1.2, vol: 0.7 }); sfx(w, 'thunder', x, { pitch: 1.6, vol: 0.4 });
    }
  }, ground(e, ctx) {
    const t = e.t, draw = easeOutCubic(Math.min(1, t / 0.35)), end = Math.min(1, (life - t) / 0.5);
    const boom = t >= boomT, bk = boom ? Math.max(0, 1 - (t - boomT) / b.glow) : 0;
    const k = end;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 6, x, y, R);
    g.addColorStop(0, rgba(boom ? F.holy : F.main, (0.3 + 0.3 * bk) * k)); g.addColorStop(0.6, rgba(F.alt, 0.12 * k)); g.addColorStop(1, rgba(F.alt, 0.03 * k));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
    // the cross: crimson halo, silver body, white core
    ctx.lineCap = 'round';
    const L = A * draw;
    const cross = (wd, col, al) => {
      ctx.strokeStyle = rgba(col, al); ctx.lineWidth = wd;
      ctx.beginPath(); ctx.moveTo(x - L, y); ctx.lineTo(x + L, y); ctx.moveTo(x, y - L * SQY); ctx.lineTo(x, y + L * SQY); ctx.stroke();
    };
    cross(54, F.alt, 0.2 * k); cross(26, boom ? F.holy : F.main, (0.55 + 0.4 * bk) * k); cross(8, '#ffffff', (0.6 + 0.4 * bk) * k);
    // arm-tip diamonds
    for (const [dx, dy] of [[L, 0], [-L, 0], [0, L * SQY], [0, -L * SQY]]) {
      ctx.fillStyle = rgba(F.main, 0.9 * k); ctx.beginPath(); ctx.moveTo(x + dx, y + dy - 16); ctx.lineTo(x + dx + 11, y + dy); ctx.lineTo(x + dx, y + dy + 16); ctx.lineTo(x + dx - 11, y + dy); ctx.closePath(); ctx.fill();
    }
    runeRing(ctx, x, y, R * 0.92, t * 0.4, F.alt, 0.6 * k, 16);
    ctx.restore();
    zoneDisc(ctx, x, y, R, boom ? F.holy : F.alt, 0.7 * k, 5);
    // stakes stuck in the ground after landing
    for (const s of slots) {
      if (!s.done) continue;
      const a = Math.min(1, (life - t) / 0.5);
      ctx.save(); ctx.globalAlpha *= a; ctx.translate(s.x, s.y);
      ctx.fillStyle = '#e8eef8'; ctx.strokeStyle = '#2a2a3a'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-4, -30); ctx.lineTo(4, -30); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#4a2a1a'; ctx.fillRect(-4, -42, 8, 12);
      ctx.restore();
    }
  }, top(e, ctx) {
    const t = e.t, k = Math.min(1, t / 0.4) * Math.min(1, (life - t) / 0.6);
    const boom = t >= boomT, bk = boom ? Math.max(0, 1 - (t - boomT) / 0.8) : 0;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // blood moon above the cross, turning into dawn at the eruption
    const mx = x, my = y - 470, mr = 84;
    const dawn = boom ? Math.min(1, (t - boomT) / 0.3) : 0;
    glow(ctx, mx, my, mr * 3, dawn ? F.holy : F.alt, (0.35 + 0.3 * dawn) * k);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha *= k * (1 - 0.6 * dawn);
    const g = ctx.createRadialGradient(mx - 20, my - 20, 8, mx, my, mr);
    g.addColorStop(0, '#ffb0a0'); g.addColorStop(0.6, '#d0283a'); g.addColorStop(1, '#6a0a1a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(80,0,20,0.35)';
    for (const [cx, cy, cr] of [[-24, -14, 14], [18, 10, 18], [26, -30, 9], [-12, 32, 10]]) { ctx.beginPath(); ctx.arc(mx + cx, my + cy, cr, 0, TAU); ctx.fill(); }
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // falling stakes (from the moon)
    for (const s of slots) {
      if (s.done || t < s.t0) continue;
      const q = Math.min(1, (t - s.t0) / b.drop), qq = q * q, sy = s.y - 6 - 620 * (1 - qq);
      ctx.strokeStyle = rgba(F.alt, 0.35); ctx.lineWidth = 12; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(s.x, sy - 30); ctx.lineTo(s.x, sy - 140); ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.7); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(s.x, sy - 30); ctx.lineTo(s.x, sy - 90); ctx.stroke();
      glow(ctx, s.x, sy, 30, F.main, 0.8);
      ctx.save(); ctx.globalCompositeOperation = 'source-over';
      ctx.translate(s.x, sy);
      ctx.fillStyle = '#e8eef8'; ctx.strokeStyle = '#2a2a3a'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-5, -34); ctx.lineTo(5, -34); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#4a2a1a'; ctx.fillRect(-5, -48, 10, 14);
      ctx.restore();
    }
    // pillar of dawn light + rays
    if (boom) {
      const pk = Math.max(0, 1 - (t - boomT) / b.glow);
      softColumn(ctx, x, y - 900, y + 40, 50 + 100 * bk, '#ffffff', F.holy, 0.7 * pk);
      glow(ctx, x, y - 40, R * (0.8 + 0.4 * bk), F.holy, 0.6 * pk);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU + t * 0.4, bx = x + Math.cos(a) * R * 0.85, by = y + Math.sin(a) * R * 0.85;
        softColumn(ctx, bx, by - 240 - (i % 3) * 60, by + 10, 10 + (i % 2) * 6, F.holy, F.main, 0.5 * pk);
      }
    } else softColumn(ctx, x, y - 470, y + 20, 26, F.alt, F.alt, 0.25 * k);
    ctx.restore();
  }, lights(e, L) {
    const k = Math.min(1, (life - e.t) / 0.5);
    L.add(x, y - 60, R * 1.6, { color: e.t >= boomT ? F.holy : F.alt, intensity: (e.t >= boomT ? 1 : 0.55) * k, glow: 0.45 });
  }, end(e, w) { if (src && w.removeLightSource) w.removeLightSource(src); } });
}

// ================================================================== Kitty
/** Quick gold stab streak along `a` from the chest. */
function stabFx(world, p, a, range, F, side) {
  const x0 = p.x + Math.cos(a) * 12, y0 = chestY(p) + Math.sin(a) * 8 + side * 6, dur = 0.14;
  return spawnEffect(world, { x: x0, y: y0 + 300, life: dur, topLayer: true, render(e, ctx) {
    const k = e.t / dur, reach = range * easeOutCubic(Math.min(1, k / 0.4)), a2 = 1 - k;
    ctx.save(); ctx.translate(x0, y0); ctx.rotate(Math.atan2(Math.sin(a) * 0.78, Math.cos(a)));
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba(F.main, 0.55 * a2);
    ctx.beginPath(); ctx.moveTo(reach + 10, 0); ctx.lineTo(reach * 0.3, -9); ctx.lineTo(0, 0); ctx.lineTo(reach * 0.3, 9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.9 * a2);
    ctx.beginPath(); ctx.moveTo(reach + 6, 0); ctx.lineTo(reach * 0.4, -3); ctx.lineTo(reach * 0.15, 0); ctx.lineTo(reach * 0.4, 3); ctx.closePath(); ctx.fill();
    glow(ctx, reach, 0, 26, F.alt, 0.6 * a2);
    ctx.restore();
  } });
}
function grandHeist(world, p, b, F) {
  const x0 = p.x, y0 = p.y, gap = b.dur / b.strikes;
  const count = new Map(), path = [{ x: p.x, y: p.y - p.height * 0.5, t: 0 }];
  p.casting = Math.max(p.casting || 0, b.dur + TN('kit', 'ult', 'castPad')); p.invuln = Math.max(p.invuln || 0, b.dur + TN('kit', 'ult', 'invulnPad')); p.untargetable = true;
  for (const e of world.enemies) if (e.target === p) { e.target = null; e.retarget = 0; }
  world.fx.flashScreen(F.main, 0.18, 0.2);
  world.particles.burst('holy', p.x, p.y - p.height * 0.5, 18, { colors: [F.main, '#ffffff', F.alt], r: 40 });
  world.fx.ring(p.x, p.y, 10, 160, F.main, 0.3, 8);
  sfx(world, 'dash', p.x, { pitch: 0.8, vol: 0.7 }); sfx(world, 'pickup', p.x, { pitch: 0.9, vol: 0.6 });
  let last = null;
  const strike = (w, i, T) => {
    let best = null, bs = Infinity;
    for (const m of w.enemies) {
      if (!foe(m)) continue;
      const d0 = Math.hypot(m.x - x0, m.y - y0);
      if (d0 > b.r) continue;
      const sc = Math.hypot(m.x - p.x, m.y - p.y) * (1 + TN('kit', 'ult', 'repeatWeight') * (count.get(m) || 0)) * (m === last ? TN('kit', 'ult', 'lastPenalty') : 1) * (m.boss || m.elite ? TN('kit', 'ult', 'bigMul') : 1);
      if (sc < bs) { bs = sc; best = m; }
    }
    const ox = p.x, oy = p.y;
    w.fx.afterimage(`${p.hero.sprite}_3`, ox, oy, { h: p.height, flip: p.facing < 0, color: F.main, dur: 0.3, alpha: 0.55 });
    if (best) {
      const ang = Math.atan2(best.y - oy, best.x - ox) + (i % 2 ? 0.5 : -0.5);
      p.x = best.x + Math.cos(ang) * ((best.r || 24) + 34); p.y = best.y + Math.sin(ang) * ((best.r || 24) + 20);
      w.clampToArena(p);
      p.facing = best.x >= p.x ? 1 : -1;
      const fin = i === b.strikes - 1;
      hurt(w, p, best, b.dmg, { isUlt: true, crit: fin ? true : undefined, knockback: TN('kit', 'ult', 'strikeKnockback'), color: F.main, noSteal: true, numSize: fin ? 64 : undefined });
      stealCoin(w, p, best);
      count.set(best, (count.get(best) || 0) + 1); last = best;
      const sa = Math.atan2(best.y - p.y, best.x - p.x);
      slashFx(w, best.x, midY(best) + 10, sa + 0.6, 90, 120 * DEG, F.main, F.core, { dur: 0.18, width: 0.3, edge: F.alt, sparks: false });
      slashFx(w, best.x, midY(best) + 10, sa - 0.6, 90, 120 * DEG, F.alt, F.core, { dur: 0.18, width: 0.24, flip: true, sparks: false });
      impactFx(w, best.x, midY(best), F.main, 1.1);
      w.particles.burst('spark', best.x, midY(best), 6, { colors: [F.main, F.alt, '#ffffff'], speed: 1.2 });
      w.hitstop(0.018);
      sfx(w, 'slash', p.x, { pitch: 1.6 + (i % 3) * 0.15, vol: 0.55 });
    } else {
      const a = Math.random() * TAU, dd = 60 + Math.random() * b.r * 0.4;
      p.x = x0 + Math.cos(a) * dd; p.y = y0 + Math.sin(a) * dd * 0.7; w.clampToArena(p);
      sfx(w, 'dash', p.x, { pitch: 1.8, vol: 0.3 });
    }
    path.push({ x: p.x, y: p.y - p.height * 0.5, t: T });
    starFlash(w, p.x, p.y - p.height * 0.5, F.alt, 0.7, 0.22);
    w.particles.burst('spark', p.x, p.y - p.height * 0.5, 4, { colors: [F.main, F.alt, '#ffffff'], speed: 0.8 });
  };
  return spawnEffect(world, { x: x0, y: y0, life: b.dur + TN('kit', 'ult', 'jackpotDelay'), topLayer: true, data: { n: 0 }, update(e, w, dt) {
    const d = e.data;
    if (gone(p)) { p.untargetable = false; e.t = e.life; d.dead = true; return; }
    while (d.n < b.strikes && e.t >= d.n * gap) strike(w, d.n++, e.t);
    if (Math.random() < dt * 30) w.particles.emit('spark', p.x + (Math.random() - 0.5) * 60, p.y - Math.random() * p.height, { n: 1, colors: [F.main, '#fff6c0'], speed: 0.4 });
  }, render(e, ctx) {
    // blink streaks between the strike points: dark under-stroke (reads on sand / snow), teal halo, gold body, white core
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const seg = (i, wd, col, al) => { const a0 = path[i - 1], a1 = path[i]; ctx.strokeStyle = rgba(col, al); ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(a1.x, a1.y); ctx.stroke(); };
    for (let i = 1; i < path.length; i++) {
      const al = Math.max(0, 1 - (e.t - path[i].t) / 0.5);
      if (al > 0) seg(i, 14, F.dark, 0.45 * al);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 1; i < path.length; i++) {
      const al = Math.max(0, 1 - (e.t - path[i].t) / 0.5);
      if (al <= 0) continue;
      seg(i, 30, F.alt, 0.28 * al); seg(i, 12, F.main, 0.9 * al); seg(i, 4, '#ffffff', 0.95 * al);
      glow(ctx, path[i].x, path[i].y, 50, F.alt, 0.5 * al);
    }
    glow(ctx, p.x, p.y - p.height * 0.5, 100, F.main, 0.5);
    glow(ctx, p.x, p.y - p.height * 0.5, 60, F.alt, 0.35);
    ctx.restore();
    // gold coins swirling around the heist zone
    ctx.save(); ctx.globalAlpha *= Math.min(1, e.t * 5);
    for (let i = 0; i < 10; i++) {
      const an = e.t * 3 + (i * TAU) / 10, rr = 70 + 18 * Math.sin(e.t * 5 + i);
      drawCoin(ctx, p.x + Math.cos(an) * rr, p.y - p.height * 0.5 + Math.sin(an) * rr * 0.45, 7, e.t * 14 + i, null);
    }
    ctx.restore();
  }, end(e, w) {
    p.untargetable = false;
    if (e.data.dead || gone(p)) return;
    // reappear in the middle of the loot (centroid of the monsters still in the heist zone) for the JACKPOT
    let sx = 0, sy = 0, n = 0;
    for (const m of w.enemies) if (foe(m) && Math.hypot(m.x - x0, m.y - y0) <= b.r) { sx += m.x; sy += m.y; n++; }
    if (n) {
      w.fx.afterimage(`${p.hero.sprite}_3`, p.x, p.y, { h: p.height, flip: p.facing < 0, color: F.main, dur: 0.3, alpha: 0.55 });
      const ox = p.x, oy = p.y;
      p.x = sx / n; p.y = sy / n + 10; w.clampToArena(p);
      streakFx(w, ox, oy, p.x, p.y, F.main, '#ffffff', 40, 0.35);
    }
    jackpot(w, p, b, F);
  } });
}
function jackpot(world, p, b, F) {
  const x = p.x, y = p.y, c = coins(p), dmg = b.burstDmg + b.perCoin * c, R = b.burstR;
  const hs = circle(world, p, x, y, R, dmg, { isUlt: true, heavy: true, knockback: b.knockback, color: F.main, noSteal: true, numSize: 60 });
  for (const m of hs) world.particles.burst('hit', m.x, midY(m), 6, { colors: [F.main, '#ffffff', F.ruby], speed: 1.2 });
  world.fx.flashScreen('#fff2b0', 0.22, 0.16);
  world.fx.ring(x, y, 20, R * 1.2, F.main, 0.45, 14);
  world.fx.ring(x, y, 10, R * 0.8, F.alt, 0.38, 7);
  world.fx.light(x, y - 60, R * 3, F.main, 0.5, 1);
  world.particles.burst('confetti', x, y - 60, 20, { colors: [F.main, '#fff6c0', F.alt, F.ruby] });
  world.particles.burst('holy', x, y - 50, 16, { colors: [F.main, '#ffffff'], r: R * 0.4, speed: 1.3 });
  coinFountain(world, x, y, 16 + c * 3, 1.2);
  world.shake(10, 0.35); world.hitstop(0.05);
  world.fx.sticker(x, y - p.height - 120, 'JACKPOT!', F.main);
  sfx(world, 'explosion', x, { pitch: 1.5, vol: 0.7 }); sfx(world, 'pickup', x, { pitch: 1.1, vol: 0.8 }); sfx(world, 'blessing', x, { pitch: 1.6, vol: 0.4 });
  // giant spinning coin rising over Kitty, then bursting
  const life = 0.75;
  spawnEffect(world, { x, y: y + 300, life, topLayer: true, render(e, ctx) {
    const k = e.t / life, g = easeOutBack(Math.min(1, k / 0.35)), a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    const cy = y - p.height - 50 - 60 * easeOutCubic(k);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, cy, 120 * g, F.main, 0.7 * a);
    for (let i = 0; i < 12; i++) {
      const an = (i / 12) * TAU + e.t * 2;
      ctx.strokeStyle = rgba('#fff6c0', 0.5 * a); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(an) * 50 * g, cy + Math.sin(an) * 50 * g); ctx.lineTo(x + Math.cos(an) * 110 * g, cy + Math.sin(an) * 110 * g); ctx.stroke();
    }
    ctx.restore();
    ctx.save(); ctx.globalAlpha *= a;
    drawCoin(ctx, x, cy, 38 * g, e.t * 9, F.ruby);
    ctx.restore();
  } });
}

// ================================================================== Hana
function fanThrow(world, p, a, b, F) {
  const m = handPos(p, a), ca = Math.cos(a), sa = Math.sin(a);
  const x0 = m.x, y0 = m.y, z = m.z, tOut = (b.range / b.speed) * TN('hana', 'basic', 'outTimeMul'), maxLife = tOut + TN('hana', 'basic', 'maxReturnT');
  const outHits = new Set(), backHits = new Set();
  return spawnEffect(world, { x: x0, y: y0, life: maxLife, topLayer: true, data: { x: x0, y: y0, back: false, spin: Math.random() * TAU, trail: [] }, update(e, w, dt) {
    const d = e.data;
    d.spin += dt * 24;
    let nx, ny;
    if (!d.back) {
      const k = Math.min(1, e.t / tOut), g = 1 - (1 - k) * (1 - k);
      nx = x0 + ca * b.range * g; ny = y0 + sa * b.range * g;
      if (k >= 1) d.back = true;
    } else {
      if (gone(p)) { e.t = e.life; return; }
      const tx = p.x, ty = p.y + 2, dx = tx - d.x, dy = ty - d.y, dd = Math.hypot(dx, dy) || 1;
      if (dd < TN('hana', 'basic', 'catchR')) { w.particles.burst('spark', p.x, p.y - z, 4, { colors: [F.main, F.core], speed: 0.6 }); e.t = e.life; return; }
      const v = b.speed * b.back * Math.min(TN('hana', 'basic', 'returnMaxMul'), TN('hana', 'basic', 'returnStartMul') + (e.t - tOut) * TN('hana', 'basic', 'returnAccel'));
      nx = d.x + (dx / dd) * Math.min(dd, v * dt); ny = d.y + (dy / dd) * Math.min(dd, v * dt);
    }
    const hs = lineHit(w, p, d.x, d.y, nx, ny, TN('hana', 'basic', 'width'), b.dmg, { exclude: d.back ? backHits : outHits, knockback: TN('hana', 'basic', 'knockback'), color: F.main });
    for (const t of hs) {
      impactFx(w, t.x, midY(t), F.main, 0.7);
      w.particles.burst('spark', t.x, midY(t), 4, { colors: [F.main, '#ffffff', F.core], speed: 0.8 });
    }
    if (hs.length) sfx(w, 'slash', nx, { pitch: 1.9 + Math.random() * 0.3, vol: 0.32 });
    d.trail.push({ x: nx, y: ny - z }); if (d.trail.length > 9) d.trail.shift();
    d.x = nx; d.y = ny; e.x = nx; e.y = ny;
  }, render(e, ctx) {
    const d = e.data, T = d.trail;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 1; i < T.length; i++) {
      const k = i / T.length;
      ctx.strokeStyle = rgba(F.main, 0.4 * k); ctx.lineWidth = 16 * k;
      ctx.beginPath(); ctx.moveTo(T[i - 1].x, T[i - 1].y); ctx.lineTo(T[i].x, T[i].y); ctx.stroke();
    }
    glow(ctx, d.x, d.y - z, 40, F.main, 0.55);
    ctx.restore();
    drawShadow(ctx, d.x, d.y, 16, 6, 0.25);
    drawFan(ctx, d.x, d.y - z, 1.15, d.spin, F);
  } });
}
/** Two big fans twirling around Hana + an outward spiral of tea leaves (Fan Dance). */
function fanWhirl(world, p, b, F) {
  const life = 0.6, leaves = [];
  for (let i = 0; i < 22; i++) leaves.push({ a: (i / 22) * TAU, sp: 5 + Math.random() * 3, h: 10 + Math.random() * 80, s: 0.9 + Math.random() * 0.7, c: i % 3 });
  return spawnEffect(world, { x: p.x, y: p.y + 4, life, topLayer: true, update(e) { e.x = p.x; e.y = p.y + 4; }, render(e, ctx) {
    const k = e.t / life, g = easeOutCubic(k), a = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
    const cy = p.y - p.height * 0.45;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, p.x, cy, 120, F.main, 0.4 * a);
    ctx.restore();
    for (const L of leaves) {
      const an = L.a + e.t * L.sp, rr = 30 + b.r * g;
      drawLeaf(ctx, p.x + Math.cos(an) * rr, p.y + Math.sin(an) * rr * 0.5 - L.h * (1 - g * 0.5), L.s, an + Math.PI / 2, [F.main, '#c8f0a0', F.dark][L.c], a);
    }
    for (let i = 0; i < 2; i++) {
      const an = e.t * 16 + i * Math.PI;
      drawFan(ctx, p.x + Math.cos(an) * 62, cy + Math.sin(an) * 26, 1.5, an + Math.PI / 2, F);
    }
  } });
}
function teaGarden(world, p, b, F) {
  const x = p.x, y = p.y, R = b.r, life = b.dur + 0.5;
  const lanterns = [], leaves = [];
  for (let i = 0; i < 10; i++) lanterns.push({ a: (i / 10) * TAU, h: 78 + (i % 3) * 14, ph: Math.random() * TAU });
  for (let i = 0; i < 18; i++) leaves.push({ a: Math.random() * TAU, rr: 0.25 + Math.random() * 0.7, sp: (1 + Math.random() * 1.2) * (i % 2 ? 1 : -1), h: 8 + Math.random() * 60, s: 1 + Math.random() * 0.8, c: i % 3 });
  const src = world.addLightSource ? world.addLightSource({ x, y, r: R, life, visual: false, color: F.alt }) : null;
  world.fx.ring(x, y, 20, R, F.main, 0.5, 10);
  world.fx.flashScreen('#e8ffd8', 0.18, 0.2);
  sfx(world, 'heal', x, { pitch: 0.9, vol: 0.6 }); sfx(world, 'blessing', x, { pitch: 1.1, vol: 0.5 });
  return spawnEffect(world, { x, y, life, sortBias: -60, data: { tick: TN('hana', 'ult', 'firstTick'), healT: 0, first: new Set(), end: false, sp: 0 }, update(e, w, dt) {
    const d = e.data, on = e.t < b.dur;
    if (on) {
      d.tick -= dt;
      if (d.tick <= 0) {
        d.tick += b.tick;
        const hs = circle(w, p, x, y, R, b.dmg, { isUlt: true, noFx: true, silent: true, slow: { amt: b.slow, dur: TN('hana', 'ult', 'slowDur') }, color: F.main, flash: 0.05 });
        for (const m of hs) if (Math.random() < 0.4) w.particles.emit('spark', m.x, midY(m), { n: 2, colors: [F.main, F.core] });
      }
      d.healT -= dt;
      if (d.healT <= 0) {
        d.healT = TN('hana', 'ult', 'healInterval');
        for (const a of heroes(w)) {
          if (Math.hypot(a.x - x, a.y - y) > R) continue;
          hanaHeal(w, p, a, a.maxHp * b.hps * TN('hana', 'ult', 'healInterval'), !d.first.has(a));
          if (!d.first.has(a)) w.particles.burst('heal', a.x, a.y - a.height * 0.6, 6, { r: 20 });
          d.first.add(a);
        }
      }
      d.sp -= dt;
      if (d.sp <= 0) {
        d.sp = 0.06;
        const an = Math.random() * TAU, dd = Math.sqrt(Math.random()) * R;
        w.particles.emit(Math.random() < 0.5 ? 'mote' : 'holy', x + Math.cos(an) * dd, y + Math.sin(an) * dd - 10, { n: 1, colors: [F.alt, F.core, F.main] });
        if (Math.random() < 0.3) w.particles.emit('smoke', x + (Math.random() - 0.5) * 40, y - 20, { n: 1, size: 0.5, speed: 0.3, colors: ['#f4f8f0', '#e0ece0'] });
      }
    } else if (!d.end) {
      d.end = true;
      const hs = circle(w, p, x, y, R, b.endDmg, { isUlt: true, knockback: b.knockback, color: F.main });
      for (const m of hs) impactFx(w, m.x, midY(m), F.main, 1);
      w.fx.ring(x, y, R * 0.3, R * 1.2, F.main, 0.4, 10);
      w.fx.ring(x, y, 10, R * 0.9, F.alt, 0.35, 6);
      w.particles.burst('holy', x, y - 40, 16, { colors: [F.main, F.alt, F.core], r: R * 0.5, speed: 1.3 });
      w.shake(6, 0.2);
      sfx(w, 'slash', x, { pitch: 1.1, vol: 0.6 }); sfx(w, 'holy', x, { pitch: 1.4, vol: 0.4 });
    }
  }, ground(e, ctx) {
    const t = e.t, k = Math.min(1, t / 0.35) * Math.min(1, (life - t) / 0.5);
    if (k <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 8, x, y, R);
    g.addColorStop(0, rgba(F.alt, 0.34 * k)); g.addColorStop(0.5, rgba(F.main, 0.18 * k)); g.addColorStop(1, rgba(F.main, 0.05 * k));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
    // big folding-fan mandala: ribs + two paper bands (slowly opening)
    const open = easeOutCubic(Math.min(1, t / 0.6)), rot = t * 0.25;
    ctx.strokeStyle = rgba(F.core, 0.45 * k); ctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) { const a = rot + (i / 24) * TAU * open; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * R * 0.18, y + Math.sin(a) * R * 0.18); ctx.lineTo(x + Math.cos(a) * R * 0.86, y + Math.sin(a) * R * 0.86); ctx.stroke(); }
    ctx.lineWidth = 10; ctx.strokeStyle = rgba(F.main, 0.4 * k);
    ctx.beginPath(); ctx.arc(x, y, R * 0.62, rot, rot + TAU * open); ctx.stroke();
    ctx.lineWidth = 5; ctx.strokeStyle = rgba(F.pink || F.alt, 0.4 * k);
    ctx.beginPath(); ctx.arc(x, y, R * 0.4, -rot, -rot + TAU * open); ctx.stroke();
    ctx.restore();
    runeRing(ctx, x, y, R * 0.8, -t * 0.5, F.alt, 0.6 * k, 20);
    zoneDisc(ctx, x, y, R, F.main, 0.85 * k, 5);
  }, top(e, ctx) {
    const t = e.t, k = Math.min(1, t / 0.4) * Math.min(1, (life - t) / 0.5);
    if (k <= 0) return;
    // steam wisps over the centre
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.6 + i / 3) % 1;
      glow(ctx, x + Math.sin(t * 2 + i * 2) * 14, y - 30 - ph * 120, 30 + ph * 30, '#f4fff0', 0.25 * (1 - ph) * k);
    }
    ctx.restore();
    // whirling tea-leaf blades
    for (const L of leaves) {
      const an = L.a + t * L.sp * 1.6, rr = R * L.rr;
      drawLeaf(ctx, x + Math.cos(an) * rr, y + Math.sin(an) * rr - L.h, L.s * 1.7, an + Math.PI / 2 * Math.sign(L.sp), [F.main, '#c8f0a0', F.dark][L.c], 0.95 * k);
    }
    // floating lanterns on the rim
    for (const L of lanterns) {
      const an = L.a + t * 0.2, lx = x + Math.cos(an) * R * 0.93, ly = y + Math.sin(an) * R * 0.93 - L.h - Math.sin(t * 2 + L.ph) * 6;
      drawLantern(ctx, lx, ly, 1.65, t + L.ph, F, k);
    }
  }, lights(e, L) {
    const k = Math.min(1, (life - e.t) / 0.5);
    L.add(x, y - 60, R * 1.5, { color: F.alt, intensity: 0.8 * k, glow: 0.4 });
  }, end(e, w) { if (src && w.removeLightSource) w.removeLightSource(src); } });
}

// ================================================================== Mei
function dart(world, p, a, o, from) {
  const F = p.hero.fx, T = p.hero.trait || {};
  const cc = critBase(p, null) + (T.crit || 0);   // the sheet Critical (audit 2026-10-25: was the old stats.crit)
  const crit = rng.chance(cc);
  const base = { look: 'dart', speed: o.speed, dmg: o.dmg, life: o.range / o.speed, homing: o.homing || 0, homingRange: TN('mei', 'skill', 'dartHomingRange'), radius: TN('mei', 'skill', 'dartRadius'), size: 1.15, glow: 60, crit,
    hurtOpts: o.hurtOpts || null, delay: o.delay || 0,
    onHit(w, t, pr) {
      impactFx(w, pr.x, pr.y - pr.z, pr.crit ? F.alt : F.main, pr.crit ? 0.9 : 0.55);
      if (pr.crit && o.bounce) {
        let nb = null, nd = T.bounceR || 300;
        for (const m of w.enemies) { if (m === t || !foe(m)) continue; const d = Math.hypot(m.x - t.x, m.y - t.y); if (d < nd) { nd = d; nb = m; } }
        if (nb) {
          const q = w.add(new ThiefProj(Object.assign({}, base, { x: t.x, y: t.y + 2, z: pr.z, angle: Math.atan2(nb.y - t.y, nb.x - t.x), crit: undefined, delay: 0, onHit: (w2, t2, pr2) => impactFx(w2, pr2.x, pr2.y - pr2.z, F.main, 0.55),
            team: 'player', source: p, palette: F, color: F.main, kind: 'phys' })));
          if (q && q.hits) q.hits.add(t);
          w.particles.burst('spark', t.x, midY(t), 4, { colors: [F.alt, '#ffffff'], speed: 0.8 });
        }
      }
    } };
  if (from) return world.add(new ThiefProj(Object.assign({ x: from.x, y: from.y, z: from.z, angle: a, team: 'player', source: p, palette: F, color: F.main, kind: 'phys' }, base)));
  return shoot(world, p, a, base);
}
function swallowDive(world, p, aim, b, F) {
  const x0 = p.x, y0 = p.y;
  let dx = aim.x - x0, dy = aim.y - y0, d = Math.hypot(dx, dy);
  if (d < TN('mei', 'skill', 'minAimDist')) { dx = Math.cos(aim.angle); dy = Math.sin(aim.angle); d = b.dist * TN('mei', 'skill', 'shortAimMul'); } else { dx /= d; dy /= d; d = Math.min(b.dist, d); }
  const tx = x0 + dx * d, ty = y0 + dy * d, dur = b.flight;
  p.casting = Math.max(p.casting || 0, dur + TN('mei', 'skill', 'castPad')); p.invuln = Math.max(p.invuln || 0, dur + TN('mei', 'skill', 'invulnPad'));
  p.hopT = p.hopDur = dur; p.hopH = 80;
  p.poseF = 1; p.poseT = dur;
  if (Math.abs(dx) > 0.12) p.facing = dx > 0 ? 1 : -1;
  world.particles.burst('dust', x0, y0, 6, { r: 14 });
  world.fx.telegraphCircle(tx, ty, b.r, dur, { color: F.main, team: 'player', alpha: 0.6 });
  sfx(world, 'dash', p.x, { pitch: 1.6, vol: 0.6 });
  return spawnEffect(world, { x: x0, y: y0, life: dur, topLayer: true, data: { after: 0 }, update(e, w, dt) {
    if (gone(p)) { e.t = e.life; e.data.dead = true; return; }
    const k = Math.min(1, e.t / dur), g = k * k * (3 - 2 * k);
    p.x = x0 + (tx - x0) * g; p.y = y0 + (ty - y0) * g; w.clampToArena(p);
    e.data.after -= dt;
    if (e.data.after <= 0) { e.data.after = 0.03; w.fx.afterimage(`${p.hero.sprite}_1`, p.x, p.y - hopOf(p), { h: p.height, flip: p.facing < 0, color: F.main, dur: 0.25, alpha: 0.45 }); }
  }, render(e, ctx) {
    if (gone(p)) return;
    const k = e.t / dur, flap = Math.sin(e.t * 30), cy = p.y - p.height * 0.55 - hopOf(p);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, p.x, cy, 110, F.main, 0.5);
    for (const side of [-1, 1]) {
      const span = 84 + 20 * flap;
      ctx.fillStyle = rgba(F.main, 0.75 * (1 - k * 0.3));
      ctx.beginPath(); ctx.moveTo(p.x, cy);
      ctx.quadraticCurveTo(p.x + side * span * 0.5, cy - 40 - 20 * flap, p.x + side * span, cy - 10 - 26 * flap);
      ctx.quadraticCurveTo(p.x + side * span * 0.55, cy + 6, p.x + side * 10, cy + 14);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba(F.alt, 0.95); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(p.x, cy); ctx.quadraticCurveTo(p.x + side * span * 0.5, cy - 40 - 20 * flap, p.x + side * span, cy - 10 - 26 * flap); ctx.stroke();
      // feather tips
      ctx.fillStyle = rgba(F.core, 0.7);
      for (let f = 1; f <= 3; f++) { const u = 0.45 + f * 0.17, fx = p.x + side * span * u, fy = cy - 8 - 22 * flap * u + f * 4; ctx.beginPath(); ctx.ellipse(fx, fy, 9, 3.2, side * 0.5, 0, TAU); ctx.fill(); }
    }
    ctx.restore();
  }, end(e, w) {
    if (e.data.dead || gone(p)) return;
    const hs = circle(w, p, p.x, p.y, b.r, b.dmg, { isSkill: true, knockback: TN('mei', 'skill', 'landKnockback'), color: F.main });
    for (const m of hs) impactFx(w, m.x, midY(m), F.main, 1);
    w.fx.ring(p.x, p.y, 10, b.r * 1.15, F.main, 0.32, 10);
    w.fx.ring(p.x, p.y, 6, b.r * 0.75, F.alt, 0.26, 5);
    w.fx.light(p.x, p.y - 40, b.r * 2.6, F.main, 0.4, 0.9);
    w.particles.burst('magic', p.x, p.y - 30, 14, { colors: [F.main, F.alt, F.core], r: 40 });
    w.particles.burst('dust', p.x, p.y, 8, { r: 30 });
    w.shake(6, 0.18);
    const from = { x: p.x, y: p.y, z: p.height * 0.45 };
    for (let i = 0; i < b.darts; i++) dart(w, p, (i / b.darts) * TAU + 0.2, { speed: b.dartSpeed, dmg: b.dartDmg, range: b.dartRange, hurtOpts: { isSkill: true } }, from);
    buff(w, p, 'speed', b.speed, b.speedDur, 'SPD', F.main);
    sfx(w, 'explosion', p.x, { pitch: 2.2, vol: 0.4 }); sfx(w, 'arrow', p.x, { pitch: 1.8, vol: 0.5 });
  } });
}
function swallowFlock(world, p, b, F) {
  const life = b.dur + 0.7, birds = [], claim = new Map();
  const cy0 = p.height * 0.55;
  for (let i = 0; i < b.birds; i++) {
    const a = (i / b.birds) * TAU + Math.random() * 0.3;
    birds.push({ x: p.x, y: p.y, z: cy0, h: a, sp: TN('mei', 'ult', 'birdSpeed') + Math.random() * TN('mei', 'ult', 'birdSpeedVar'), tgt: null, dives: b.dives, cd: TN('mei', 'ult', 'startDelay') + Math.random() * TN('mei', 'ult', 'startDelayVar'), trail: [], flap: Math.random() * TAU, done: false, alpha: 0, orb: (i % 2 ? 1 : -1) });
  }
  world.fx.flashScreen('#d8fff0', 0.18, 0.2);
  world.fx.ring(p.x, p.y, 10, 200, F.main, 0.4, 8);
  world.particles.burst('magic', p.x, p.y - cy0, 20, { colors: [F.main, F.alt, F.core], r: 40, speed: 1.4 });
  sfx(world, 'blessing', p.x, { pitch: 1.8, vol: 0.5 }); sfx(world, 'dash', p.x, { pitch: 1.9, vol: 0.6 });
  const pick = (w, s) => {
    let best = null, bs = Infinity;
    for (const m of w.enemies) {
      if (!foe(m)) continue;
      const dp = Math.hypot(m.x - p.x, m.y - p.y);
      if (dp > b.range) continue;
      const sc = Math.hypot(m.x - s.x, m.y - s.y) * (1 + TN('mei', 'ult', 'claimWeight') * (claim.get(m) || 0)) * (m.boss || m.elite ? TN('mei', 'ult', 'bigMul') : 1);
      if (sc < bs) { bs = sc; best = m; }
    }
    if (best) claim.set(best, (claim.get(best) || 0) + 1);
    return best;
  };
  return spawnEffect(world, { x: p.x, y: p.y, life, topLayer: true, update(e, w, dt) {
    const ox = gone(p) ? e.x : p.x, oy = gone(p) ? e.y : p.y;
    e.x = ox; e.y = oy;
    for (const s of birds) {
      s.flap += dt * 22;
      if (s.done) {
        s.alpha = Math.max(0, s.alpha - dt * 2.5); s.z += 260 * dt;
        s.x += Math.cos(s.h) * s.sp * dt; s.y += Math.sin(s.h) * s.sp * dt;
      } else {
        s.alpha = Math.min(1, s.alpha + dt * 5);
        s.cd -= dt;
        if (s.tgt && !foe(s.tgt)) { claim.set(s.tgt, Math.max(0, (claim.get(s.tgt) || 1) - 1)); s.tgt = null; }
        if (!s.tgt && s.cd <= 0) s.tgt = pick(w, s);
        let want, zWant, turn = TN('mei', 'ult', 'turnRate'), sp = s.sp;
        if (s.tgt && s.cd <= 0) {
          want = Math.atan2(s.tgt.y - s.y, s.tgt.x - s.x); zWant = (s.tgt.height || 80) * 0.5; turn = TN('mei', 'ult', 'chaseTurn'); sp = s.sp * TN('mei', 'ult', 'chaseSpeedMul');
        } else {
          // circle around Mei while waiting
          const oa = e.t * 2.2 * s.orb + s.flap * 0.02, px = ox + Math.cos(oa) * 140, py = oy + Math.sin(oa) * 80;
          want = Math.atan2(py - s.y, px - s.x); zWant = cy0 + 50;
        }
        const da = angleDiff(s.h, want);
        s.h += Math.max(-turn * dt, Math.min(turn * dt, da));
        s.x += Math.cos(s.h) * sp * dt; s.y += Math.sin(s.h) * sp * dt;
        s.z += (zWant - s.z) * Math.min(1, dt * 5);
        if (s.tgt && s.cd <= 0) {
          const t = s.tgt, dd = Math.hypot(t.x - s.x, t.y - s.y);
          if (dd < b.hitR + (t.r || 20)) {
            hurt(w, p, t, b.dmg, { isUlt: true, color: F.main, knockback: TN('mei', 'ult', 'knockback'), kx: Math.cos(s.h), ky: Math.sin(s.h), silent: Math.random() < 0.5 });
            impactFx(w, t.x, midY(t), F.main, 0.9);
            w.particles.burst('spark', t.x, midY(t), 5, { colors: [F.main, F.alt, '#ffffff'], speed: 1 });
            claim.set(t, Math.max(0, (claim.get(t) || 1) - 1));
            s.tgt = null; s.dives--; s.cd = TN('mei', 'ult', 'diveCd');
            if (s.dives <= 0) s.done = true;
          }
        }
        if (e.t > b.dur) s.done = true;
      }
      s.trail.push({ x: s.x, y: s.y - s.z }); if (s.trail.length > 10) s.trail.shift();
      if (!s.done && Math.random() < dt * 6) w.particles.emit('spark', s.x, s.y - s.z, { n: 1, colors: [F.main, F.alt, '#ffffff'], size: 0.6, speed: 0.2 });
    }
  }, render(e, ctx) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const s of birds) {
      if (s.alpha <= 0.01) continue;
      const T = s.trail;
      for (let i = 1; i < T.length; i++) {
        const k = i / T.length;
        ctx.strokeStyle = rgba(F.main, 0.3 * k * s.alpha); ctx.lineWidth = 22 * k;
        ctx.beginPath(); ctx.moveTo(T[i - 1].x, T[i - 1].y); ctx.lineTo(T[i].x, T[i].y); ctx.stroke();
        ctx.strokeStyle = rgba(i > T.length - 4 ? F.alt : F.core, 0.7 * k * s.alpha); ctx.lineWidth = 6 * k;
        ctx.beginPath(); ctx.moveTo(T[i - 1].x, T[i - 1].y); ctx.lineTo(T[i].x, T[i].y); ctx.stroke();
      }
      glow(ctx, s.x, s.y - s.z, 56, F.main, 0.6 * s.alpha);
      glow(ctx, s.x, s.y - s.z, 24, F.alt, 0.5 * s.alpha);
    }
    ctx.restore();
    for (const s of birds) if (s.alpha > 0.01) drawSwallow(ctx, s.x, s.y - s.z, s.h, s.flap, 2.1, F, s.alpha);
  }, lights(e, L) {
    const k = Math.min(1, (life - e.t) / 0.5);
    L.add(e.x, e.y - 80, 420, { color: F.main, intensity: 0.5 * k, glow: 0.3 });
  } });
}

/** Mei's blade strike on every monster passing `test`: Swallow's Eye pre-rolls each crit (+crit) and a critical
 *  strike sends a jade feather cut to the nearest other monster within trait.bounceR of the target (instant, no
 *  projectile). `hit` = this swing's monsters (never cut twice). Returns the monsters struck by the blades. */
function meiStrike(world, p, hit, test, dmg, knockback, b) {
  const F = p.hero.fx, T = p.hero.trait || {};
  const cc = critBase(p, null) + (T.crit || 0);   // the sheet Critical (audit 2026-10-25: was the old stats.crit)
  const hs = [];
  for (const t of world.enemies) if (foe(t) && test(t)) hs.push(t);
  for (const t of hs) hit.add(t);
  const cuts = [];
  for (const t of hs) {
    const crit = rng.chance(cc);
    hurt(world, p, t, dmg, { from: { x: p.x, y: p.y }, knockback, color: F.main, crit });
    if (!crit) continue;
    let nb = null, nd = T.bounceR || 150;
    for (const m of world.enemies) { if (hit.has(m) || !foe(m)) continue; const d = Math.hypot(m.x - t.x, m.y - t.y); if (d < nd) { nd = d; nb = m; } }
    if (nb) { hit.add(nb); cuts.push([t, nb]); }
  }
  for (const [t, nb] of cuts) {
    hurt(world, p, nb, dmg, { from: { x: t.x, y: t.y }, knockback: knockback * TN('mei', 'basic', 'cutKnockbackMul'), color: F.alt, crit: true });
    featherCut(world, t.x, midY(t), nb.x, midY(nb), F);
    world.particles.burst('spark', nb.x, midY(nb), 4, { colors: [F.alt, '#ffffff'], speed: 0.8 });
  }
  return hs;
}
/** Small jade swallow feathers that flutter out of a slash and fade (pure visual). */
function featherFx(world, x, y, F, n, spread) {
  const fs = [];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU;
    fs.push({ x: x + Math.cos(a) * spread * Math.random() * 0.5, y: y + Math.sin(a) * spread * Math.random() * 0.3, vx: Math.cos(a) * (40 + Math.random() * 60), vy: -30 - Math.random() * 50, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 9, s: 0.8 + Math.random() * 0.5, gold: Math.random() < 0.35 });
  }
  const life = 0.55;
  world.particles.burst('spark', x, y, 3, { colors: [F.main, F.alt, '#ffffff'], speed: 0.6 });
  return spawnEffect(world, { x, y: y + 200, life, topLayer: true, update(e, w, dt) {
    for (const f of fs) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 160 * dt; f.vx *= 1 - dt * 2.5; f.rot += f.vr * dt; }
  }, render(e, ctx) {
    const k = e.t / life, al = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const f of fs) {
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot + Math.sin(e.t * 14 + f.rot) * 0.4); ctx.scale(f.s, f.s);
      glow(ctx, 0, 0, 16, f.gold ? F.alt : F.main, 0.35 * al);
      ctx.fillStyle = rgba(f.gold ? F.alt : F.main, 0.85 * al);
      ctx.beginPath(); ctx.ellipse(0, 0, 9, 3, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(F.core, 0.9 * al); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(8, 0); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  } });
}
/** Swallow's Eye ricochet: a jade feather streaks from monster a to monster b (pure visual, damage already dealt). */
function featherCut(world, x1, y1, x2, y2, F) {
  const dur = 0.22, ang = Math.atan2(y2 - y1, x2 - x1);
  return spawnEffect(world, { x: (x1 + x2) / 2, y: Math.max(y1, y2) + 120, life: dur, topLayer: true, render(e, ctx) {
    const k = e.t / dur, u = easeOutCubic(Math.min(1, k / 0.6)), a = 1 - k;
    const hx = x1 + (x2 - x1) * u, hy = y1 + (y2 - y1) * u;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(F.main, 0.5 * a); ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = rgba(F.alt, 0.9 * a); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(hx, hy); ctx.stroke();
    glow(ctx, hx, hy, 26, F.alt, 0.6 * a);
    ctx.translate(hx, hy); ctx.rotate(ang);
    ctx.fillStyle = rgba(F.core, 0.95 * a);
    ctx.beginPath(); ctx.ellipse(0, 0, 12, 3.5, 0, 0, TAU); ctx.fill();
    ctx.restore();
  } });
}

// ================================================================== Zahra
function mirage(world, p, x, y, b, F, flip0) {
  const life = b.mirageDur, h = p.height, frame = `${p.hero.sprite}_3`;
  return spawnEffect(world, { x, y, life, data: { tick: TN('zahra', 'skill', 'mirageFirstTick'), sp: 0 }, update(e, w, dt) {
    const d = e.data;
    d.tick -= dt;
    if (d.tick <= 0) { d.tick += b.tick; circle(w, p, x, y, b.mirageR, b.mirageDmg, { isSkill: true, noFx: true, silent: true, slow: { amt: b.slow, dur: TN('zahra', 'skill', 'mirageSlowDur') }, color: F.main, flash: 0.05 }); }
    d.sp -= dt;
    if (d.sp <= 0) { d.sp = 0.05; const a = Math.random() * TAU; w.particles.emit('sandgrain', x + Math.cos(a) * b.mirageR * 0.8, y + Math.sin(a) * b.mirageR * 0.5 - 10, { n: 1 }); }
  }, render(e, ctx) {
    const t = e.t, k = Math.min(1, t / 0.15) * Math.min(1, (life - t) / 0.35);
    // sand swirl rings on the ground
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const rr = b.mirageR * (0.5 + i * 0.22), a0 = t * (4 - i) + i * 2;
      ctx.strokeStyle = rgba(i === 1 ? F.alt : F.sand || F.main, 0.45 * k); ctx.lineWidth = 4 - i;
      ctx.beginPath(); ctx.ellipse(x, y, rr, rr * 0.38, 0, a0, a0 + 2.2); ctx.stroke();
    }
    glow(ctx, x, y - h * 0.45, h * 0.7, F.main, 0.3 * k);
    ctx.restore();
    const flip = Math.floor(t * 8) % 2 ? !flip0 : flip0;
    drawSprite(ctx, frame, x, y - 4 - Math.abs(Math.sin(t * 8)) * 4, { h, flip, alpha: 0.55 * k, tint: '#ffcf6a', tintAlpha: 0.7 });
  } });
}
function sunDance(world, p, b, F) {
  const R = b.r, life = b.dur + 0.7;
  const pos = (e, i) => {
    // two counter-rotating rings (inner 3 / outer 3) that breathe in and out, so the whole mandala gets cut
    const t = e.t, ring = i % 2, ang = t * (ring ? TN('zahra', 'ult', 'outerSpin') : -TN('zahra', 'ult', 'innerSpin')) + (i * TAU) / b.blades;
    const rr = R * ((ring ? TN('zahra', 'ult', 'outerRingR') : TN('zahra', 'ult', 'innerRingR')) + TN('zahra', 'ult', 'breathe') * Math.sin(t * 2.4 + i * 1.7));
    return { x: e.data.cx + Math.cos(ang) * rr, y: e.data.cy + Math.sin(ang) * rr, ang: ring ? ang : ang + Math.PI, a0: ang, dir: ring ? 1 : -1, rr };
  };
  p.whirl = Math.max(p.whirl || 0, b.dur);
  world.fx.flashScreen('#ffd27a', 0.2, 0.2);
  world.fx.ring(p.x, p.y, 10, R, F.main, 0.45, 10);
  sfx(world, 'fire', p.x, { pitch: 0.8, vol: 0.6 }); sfx(world, 'blessing', p.x, { pitch: 1.2, vol: 0.5 });
  return spawnEffect(world, { x: p.x, y: p.y, life, sortBias: -60, data: { tick: TN('zahra', 'ult', 'firstTick'), done: false, sp: 0, cx: p.x, cy: p.y }, update(e, w, dt) {
    const d = e.data, alive = !gone(p);
    if (alive) { d.cx = p.x; d.cy = p.y; e.x = p.x; e.y = p.y; }
    if (e.t < b.dur && alive) {
      d.tick -= dt;
      if (d.tick <= 0) {
        d.tick += b.tick;
        const hit = new Set();
        for (let i = 0; i < b.blades; i++) {
          const q = pos(e, i);
          const hs = circle(w, p, q.x, q.y, b.bladeR, b.dmg, { exclude: hit, isUlt: true, noFx: true, silent: hit.size > 2, knockback: TN('zahra', 'ult', 'bladeKnockback'), color: F.main, flash: 0.06 });
          for (const m of hs) w.particles.burst('spark', m.x, midY(m), 3, { colors: [F.main, F.core, F.alt], speed: 0.9 });
        }
        if (hit.size) sfx(w, 'slash', d.cx, { pitch: 1.5 + Math.random() * 0.3, vol: 0.25 });
      }
      d.sp -= dt;
      if (d.sp <= 0) {
        d.sp = 0.03;
        const a = Math.random() * TAU, rr = R * (0.3 + Math.random() * 0.7);
        w.particles.emit(Math.random() < 0.6 ? 'sandgrain' : 'ember', d.cx + Math.cos(a) * rr, d.cy + Math.sin(a) * rr - 10, { n: 1 });
      }
    } else if (!d.done) {
      d.done = true;
      if (alive) p.whirl = 0;
      const x = d.cx, y = d.cy;
      const hs = circle(w, p, x, y, R, b.flareDmg, { isUlt: true, heavy: true, kind: 'fire', burn: { dps: b.burnDps, dur: b.burnDur }, knockback: b.knockback, color: F.main });
      for (const m of hs) w.particles.burst('fire', m.x, midY(m), 5, { r: 16 });
      w.fx.flashScreen('#ffcf6a', 0.3, 0.35);
      w.fx.ring(x, y, 20, R * 1.2, F.main, 0.5, 16);
      w.fx.ring(x, y, 10, R * 0.85, F.red, 0.4, 8);
      w.fx.ring(x, y, 30, R * 1.5, F.alt, 0.6, 4);
      w.fx.light(x, y - 60, R * 3, F.main, 0.6, 1);
      w.fx.decal(x, y, R * 0.6, 'rgba(40,16,4,0.4)', 3.5);
      w.particles.burst('fire', x, y - 30, 26, { r: R * 0.45, speed: 1.3 });
      w.particles.burst('ember', x, y - 30, 20, { r: R * 0.5, speed: 2.4 });
      w.particles.burst('holy', x, y - 60, 14, { colors: [F.main, F.core, F.alt], r: R * 0.4 });
      w.shake(12, 0.4); w.hitstop(0.05);
      sfx(w, 'explosion', x, { pitch: 1.0, vol: 0.8 }); sfx(w, 'fire', x, { pitch: 1.2, vol: 0.6 });
    }
  }, ground(e, ctx) {
    const t = e.t, x = e.data.cx, y = e.data.cy;
    const k = Math.min(1, t / 0.3) * (t < b.dur ? 1 : Math.max(0, 1 - (t - b.dur) / 0.6));
    if (k <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 6, x, y, R);
    g.addColorStop(0, rgba(F.core, 0.42 * k)); g.addColorStop(0.3, rgba(F.main, 0.3 * k)); g.addColorStop(0.75, rgba(F.red, 0.12 * k)); g.addColorStop(1, rgba(F.red, 0.03 * k));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
    // sun rays (alternating long / short spikes), rotating
    const rot = t * 0.6;
    for (let i = 0; i < 16; i++) {
      const a = rot + (i * TAU) / 16, r0 = R * 0.62, r1 = R * (i % 2 ? 0.8 : 0.97), hw = 0.09;
      ctx.fillStyle = rgba(i % 2 ? F.core : F.main, 0.5 * k);
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a - hw) * r0, y + Math.sin(a - hw) * r0); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); ctx.lineTo(x + Math.cos(a + hw) * r0, y + Math.sin(a + hw) * r0); ctx.closePath(); ctx.fill();
    }
    // eight-point star (two squares) + inner sun disc
    ctx.strokeStyle = rgba(F.alt, 0.7 * k); ctx.lineWidth = 3;
    for (const off of [0, Math.PI / 4]) {
      ctx.beginPath();
      for (let i = 0; i < 4; i++) { const a = -rot * 1.5 + off + (i * Math.PI) / 2; const px = x + Math.cos(a) * R * 0.5, py = y + Math.sin(a) * R * 0.5; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
      ctx.closePath(); ctx.stroke();
    }
    ctx.lineWidth = 4; ctx.strokeStyle = rgba(F.main, 0.85 * k);
    ctx.beginPath(); ctx.arc(x, y, R * 0.3, 0, TAU); ctx.stroke();
    glow(ctx, x, y, R * 0.42, F.core, 0.5 * k);
    ctx.restore();
    runeRing(ctx, x, y, R * 0.58, -t * 0.9, F.alt, 0.7 * k, 18);
    zoneDisc(ctx, x, y, R, F.main, 0.85 * k, 5);
  }, top(e, ctx) {
    const t = e.t;
    if (t >= b.dur + 0.05) return;
    const k = Math.min(1, t / 0.25) * Math.min(1, (b.dur - t) / 0.2 + 0.0001);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < b.blades; i++) {
      const q = pos(e, i), qy = q.y - 34;
      // orbit trail arc
      const x = e.data.cx, y = e.data.cy, a1 = q.a0, a0 = q.a0 - 0.7 * q.dir, a2 = q.a0 - 0.35 * q.dir;
      ctx.strokeStyle = rgba(F.main, 0.35 * k); ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(x, y - 34, q.rr, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke();
      ctx.strokeStyle = rgba(F.core, 0.5 * k); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y - 34, q.rr, Math.min(a2, a1), Math.max(a2, a1)); ctx.stroke();
      glow(ctx, q.x, qy, 46, F.main, 0.6 * k);
    }
    ctx.restore();
    for (let i = 0; i < b.blades; i++) {
      const q = pos(e, i);
      drawCrescent(ctx, q.x, q.y - 34, 26, q.ang + t * 9, F, k);
    }
  }, lights(e, L) {
    const k = Math.min(1, (life - e.t) / 0.5);
    L.add(e.data.cx, e.data.cy - 60, R * 1.5, { color: F.main, intensity: 0.85 * k, glow: 0.45 });
  } });
}

// ================================================================== abilities
export const ABILITIES_V8_THIEF = {
  // ------------------------------------------------------------------ Alex (Jester)
  jinx_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, n = p.stats.projectiles || 1;
    for (let i = 0; i < n; i++) {
      const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * (n - 1) * TN('jinx', 'basic', 'multiSpread') * DEG : 0);
      shoot(world, p, a, { look: 'card', speed: b.speed, dmg: b.dmg, life: b.range / b.speed, pierce: b.pierce || 0, radius: TN('jinx', 'basic', 'cardRadius'), size: 1.15, glow: 90,
        onHit(w, t, pr) { impactFx(w, pr.x, pr.y - pr.z, F.main, 0.7); w.particles.burst('spark', pr.x, pr.y - pr.z, 4, { colors: [F.main, F.gold, '#ffffff'], speed: 0.7 }); } });
    }
    const m = handPos(p, aim.angle);
    world.particles.burst('spark', m.x, m.y - m.z, 3, { colors: [F.gold, '#ffffff'], speed: 0.5 });
    sfx(world, 'slash', p.x, { pitch: 2.3 + Math.random() * 0.3, vol: 0.3 });
  } },
  jinx_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, n = b.count + Math.max(0, (p.stats.projectiles || 1) - 1) * TN('jinx', 'skill', 'extraPerProj');
    p.poseF = 3; p.poseT = Math.max(p.poseT || 0, 0.22);
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) - 0.5 : 0, a = aim.angle + u * b.spread * DEG;
      shoot(world, p, a, { look: 'pcard', speed: b.speed * (TN('jinx', 'skill', 'speedMinMul') + TN('jinx', 'skill', 'speedVarMul') * Math.random()), dmg: b.dmg, life: b.range / b.speed, radius: TN('jinx', 'skill', 'cardRadius'), size: 1.25, glow: 100, color: F.alt,
        delay: Math.abs(u) * TN('jinx', 'skill', 'fanDelay'), hurtOpts: { isSkill: true, color: F.alt },
        onHit(w, t, pr) { poison(w, p, t, b, F); toxicSplash(w, pr.x, pr.y - pr.z, F, 1); } });
    }
    slashFx(world, p.x, chestY(p), aim.angle, 120, b.spread * DEG * 1.3, F.alt, F.core, { dur: 0.2, width: 0.22, edge: F.main, sparks: false });
    const m = handPos(p, aim.angle);
    world.particles.burst('void', m.x, m.y - m.z, 6, { colors: [F.alt, '#c8ff8a'], r: 16 });
    sfx(world, 'slash', p.x, { pitch: 1.9, vol: 0.55 }); sfx(world, 'arrow', p.x, { pitch: 1.6, vol: 0.4 });
    say(p, 'poison', 0.3);
  } },
  jinx_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx;
    p.poseF = 3; p.poseT = 0.35;
    say(p, 'finale', 1, 1.8, true);
    grandFinale(world, p, aim.x, aim.y, b, F);
  } },

  // ------------------------------------------------------------------ Vesper (Vampire Hunter)
  vesper_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, n = p.stats.projectiles || 1;
    for (let i = 0; i < n; i++) {
      const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * (n - 1) * TN('vesper', 'basic', 'multiSpread') * DEG : 0);
      shoot(world, p, a, { look: 'bolt', speed: b.speed, dmg: b.dmg, life: b.range / b.speed, radius: TN('vesper', 'basic', 'boltRadius'), size: 1.1, glow: 70,
        onHit(w, t, pr) { impactFx(w, pr.x, pr.y - pr.z, F.main, 0.6); } });
    }
    const m = handPos(p, aim.angle);
    muzzleFx(world, m.x + Math.cos(aim.angle) * 10, m.y - m.z, aim.angle, F.main, 0.45);
    sfx(world, 'arrow', p.x, { pitch: 1.5 + Math.random() * 0.2, vol: 0.42 });
  } },
  vesper_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, a = aim.angle, bx = -Math.cos(a), by = -Math.sin(a), T = b.hopT;
    p.hopT = p.hopDur = T + 0.08; p.hopH = 34;
    p.invuln = Math.max(p.invuln || 0, T + TN('vesper', 'skill', 'invulnPad')); p.casting = Math.max(p.casting || 0, T);
    p.poseF = 3; p.poseT = T + 0.15;
    world.particles.burst('dust', p.x, p.y, 6, { r: 14 });
    spawnEffect(world, { x: p.x, y: p.y, life: T, data: { after: 0 }, update(e, w, dt) {
      if (gone(p)) { e.t = e.life; return; }
      p.x += (bx * b.hop / T) * dt; p.y += (by * b.hop / T) * dt; w.clampToArena(p);
      e.data.after -= dt;
      if (e.data.after <= 0) { e.data.after = 0.04; w.fx.afterimage(`${p.hero.sprite}_3`, p.x, p.y - hopOf(p), { h: p.height, flip: p.facing < 0, color: F.alt, dur: 0.22, alpha: 0.35 }); }
    } });
    stakeShot(world, p, a, b, F);
    world.camera.kick(-Math.cos(a), -Math.sin(a), 6); world.shake(4, 0.12);
    sfx(world, 'arrow', p.x, { pitch: 0.75, vol: 0.75 }); sfx(world, 'hit_heavy', p.x, { pitch: 1.6, vol: 0.3 });
    say(p, 'stake', 0.35);
  } },
  vesper_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx;
    p.poseF = 3; p.poseT = 0.4;
    say(p, 'dawn', 1, 1.8, true);
    silverDawn(world, p, aim.x, aim.y, b, F);
  } },

  // ------------------------------------------------------------------ Kitty (Gold Thief)
  kit_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1, a = aim.angle;
    const now = world.time || 0;
    p._kitStep = now - (p._kitLastT == null ? -9 : p._kitLastT) > TN('kit', 'basic', 'comboReset') ? 0 : ((p._kitStep || 0) + 1) % 3;
    p._kitLastT = now;
    if (p._kitStep === 2) {
      const hs = circle(world, p, p.x, p.y, b.spinR * k, b.spinDmg, { knockback: b.knockback * TN('kit', 'basic', 'spinKnockbackMul'), color: F.main });
      slashFx(world, p.x, chestY(p), a, b.spinR * k, 200 * DEG, F.main, F.core, { dur: 0.24, width: 0.32, edge: F.alt });
      slashFx(world, p.x, chestY(p), a + Math.PI, b.spinR * k * 0.95, 190 * DEG, F.alt, F.core, { dur: 0.22, width: 0.26, sparks: false });
      world.fx.ring(p.x, p.y, 16, b.spinR * k, F.main, 0.2, 4);
      for (const t of hs) impactFx(world, t.x, midY(t), F.main, 0.8);
      if (hs.length) world.camera.kick(Math.cos(a), Math.sin(a), 3);
      sfx(world, 'slash', p.x, { pitch: 1.15, vol: 0.6 });
    } else {
      const hs = arcHit(world, p, p.x, p.y, a, b.arc * DEG * k, b.range * k, b.dmg, { knockback: b.knockback, color: F.main });
      stabFx(world, p, a + (p._kitStep ? 0.12 : -0.12), b.range * k, F, p._kitStep ? 1 : -1);
      for (const t of hs) impactFx(world, t.x, midY(t), F.main, 0.6);
      if (hs.length) world.camera.kick(Math.cos(a), Math.sin(a), 2);
      sfx(world, 'slash', p.x, { pitch: 1.6 + Math.random() * 0.2 + p._kitStep * 0.1, vol: 0.45 });
    }
  } },
  kit_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, a = aim.angle, ca = Math.cos(a), sa = Math.sin(a);
    const dur = b.dashT, sp = b.dist / dur, hits = new Set(), x0 = p.x, y0 = p.y;
    if (Math.abs(ca) > 0.12) p.facing = ca > 0 ? 1 : -1;
    p.casting = Math.max(p.casting || 0, dur + TN('kit', 'skill', 'castPad')); p.invuln = Math.max(p.invuln || 0, dur + TN('kit', 'skill', 'invulnPad')); p.bashing = dur;
    world.particles.burst('dust', p.x, p.y, 6, { r: 14 });
    sfx(world, 'dash', p.x, { pitch: 1.5, vol: 0.7 });
    say(p, 'grab', 0.3);
    spawnEffect(world, { x: p.x, y: p.y, life: dur, data: { after: 0 }, update(e, w, dt) {
      if (gone(p)) { e.t = e.life; return; }
      const ox = p.x, oy = p.y;
      p.x += ca * sp * dt; p.y += sa * sp * dt; w.clampToArena(p);
      const hs = lineHit(w, p, ox, oy, p.x, p.y, b.width, b.dmg, { exclude: hits, knockback: b.knockback, isSkill: true, noSteal: true, color: F.main });
      for (const t of hs) {
        stealCoin(w, p, t);
        slashFx(w, t.x, midY(t) + 10, a + 0.7, 80, 110 * DEG, F.main, F.core, { dur: 0.16, width: 0.28, edge: F.alt, sparks: false });
        impactFx(w, t.x, midY(t), F.main, 0.9);
        w.particles.burst('spark', t.x, midY(t), 5, { colors: [F.main, '#ffffff', F.alt], speed: 1 });
      }
      if (hs.length) { w.hitstop(0.02); sfx(w, 'slash', p.x, { pitch: 1.5, vol: 0.5 }); }
      e.data.after -= dt;
      if (e.data.after <= 0) { e.data.after = 0.022; w.fx.afterimage(`${p.hero.sprite}_3`, p.x, p.y, { h: p.height, flip: p.facing < 0, color: F.main, dur: 0.25, alpha: 0.5 }); }
    }, end(e, w) {
      p.bashing = 0;
      if (gone(p)) return;
      streakFx(w, x0, y0, p.x, p.y, F.main, '#ffffff', 46, 0.35);
      w.fx.ring(p.x, p.y, 8, 80, F.main, 0.22, 5);
      w.particles.burst('dust', p.x, p.y, 5, { r: 12 });
    } });
  } },
  kit_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx;
    say(p, 'heist', 1, 1.8, true);
    grandHeist(world, p, b, F);
  } },

  // ------------------------------------------------------------------ Hana (Tea House Girl)
  hana_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, n = p.stats.projectiles || 1;
    for (let i = 0; i < n; i++) fanThrow(world, p, aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * (n - 1) * TN('hana', 'basic', 'multiSpread') * DEG : 0), b, F);
    sfx(world, 'slash', p.x, { pitch: 1.7 + Math.random() * 0.2, vol: 0.38 });
  } },
  hana_skill: { cast(world, p) {
    const b = S(p).skill, F = p.hero.fx;
    p.poseF = 3; p.poseT = Math.max(p.poseT || 0, 0.35);
    const hs = circle(world, p, p.x, p.y, b.r, b.dmg, { knockback: b.knockback, isSkill: true, color: F.main });
    for (const t of hs) { impactFx(world, t.x, midY(t), F.main, 0.9); world.particles.burst('spark', t.x, midY(t), 4, { colors: [F.main, F.core], speed: 0.9 }); }
    for (const a of heroes(world)) {
      if (Math.hypot(a.x - p.x, a.y - p.y) > b.healR) continue;
      hanaHeal(world, p, a, b.heal, true);
      world.particles.burst('heal', a.x, a.y - a.height * 0.6, 6, { r: 20 });
    }
    fanWhirl(world, p, b, F);
    world.fx.ring(p.x, p.y, 20, b.r * 1.1, F.main, 0.3, 10);
    world.fx.ring(p.x, p.y, 10, b.healR, F.alt, 0.4, 4);
    world.fx.light(p.x, p.y - 40, b.r * 2.4, F.main, 0.35, 0.9);
    world.particles.burst('smoke', p.x, p.y - 30, 5, { r: 40, colors: ['#f4f8f0', '#e0ece0'] });
    if (hs.length) world.shake(4, 0.12);
    sfx(world, 'slash', p.x, { pitch: 1.25, vol: 0.6 }); sfx(world, 'heal', p.x, { pitch: 1.2, vol: 0.4 });
    say(p, 'fan', 0.3);
  } },
  hana_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx;
    p.poseF = 3; p.poseT = 0.4;
    say(p, 'garden', 1, 1.8, true);
    teaGarden(world, p, b, F);
  } },

  // ------------------------------------------------------------------ Mei (Jade Swallow)
  mei_basic: { cast(world, p, aim) {
    // 2026-10-18: Jade Swallow Blades (melee, was the thrown Jade Darts): twin short swords, a 3-strike string -
    // left slash, right slash, then a full Swallow Sweep spin (finalR). Combo resets after 1 s without a swing.
    const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1, a = aim.angle;
    const now = world.time || 0;
    p._meiStep = now - (p._meiLastT == null ? -9 : p._meiLastT) > TN('mei', 'basic', 'comboReset') ? 0 : ((p._meiStep || 0) + 1) % 3;
    p._meiLastT = now;
    const hit = new Set();
    let hs;
    if (p._meiStep === 2) {
      hs = meiStrike(world, p, hit, (t) => Math.hypot(t.x - p.x, t.y - p.y) <= b.finalR * k + (t.r || 0), b.finalDmg, b.knockback * TN('mei', 'basic', 'finalKnockbackMul'), b);
      slashFx(world, p.x, chestY(p), a, b.finalR * k, 220 * DEG, F.main, F.core, { dur: 0.24, width: 0.3, edge: F.alt });
      slashFx(world, p.x, chestY(p), a + Math.PI, b.finalR * k * 0.95, 200 * DEG, F.main, F.core, { dur: 0.22, width: 0.24, flip: true, sparks: false });
      world.fx.ring(p.x, p.y, 16, b.finalR * k, F.main, 0.2, 4);
      featherFx(world, p.x, chestY(p), F, 5, b.finalR * k * 0.8);
      sfx(world, 'slash', p.x, { pitch: 1.35, vol: 0.55 });
    } else {
      const R = b.range * k, half = (b.arc * DEG * k) / 2;
      hs = meiStrike(world, p, hit, (t) => {
        const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy);
        if (d > R + (t.r || 0)) return false;
        return d <= (t.r || 0) + 8 || Math.abs(angleDiff(a, Math.atan2(dy, dx))) <= half + Math.atan2(t.r || 0, Math.max(1, d));
      }, b.dmg, b.knockback, b);
      const side = p._meiStep ? 1 : -1;
      slashFx(world, p.x + Math.cos(a) * 6, chestY(p) + Math.sin(a) * 6 + side * 5, a + side * 0.1, R, b.arc * DEG * k, F.main, F.core, { flip: p._meiStep === 1, dur: 0.17, width: 0.26, edge: F.alt });
      featherFx(world, p.x + Math.cos(a) * R * 0.6, chestY(p) + Math.sin(a) * R * 0.4, F, 2, 30);
      sfx(world, 'slash', p.x, { pitch: 1.7 + Math.random() * 0.15 + p._meiStep * 0.12, vol: 0.42 });
    }
    for (const t of hs) impactFx(world, t.x, midY(t), F.main, 0.6);
    if (hs.length) world.camera.kick(Math.cos(a), Math.sin(a), 2 + (p._meiStep === 2 ? 1 : 0));
  } },
  mei_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx;
    say(p, 'dive', 0.35);
    swallowDive(world, p, aim, b, F);
  } },
  mei_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx;
    p.poseF = 3; p.poseT = 0.4;
    say(p, 'flock', 1, 1.8, true);
    swallowFlock(world, p, b, F);
  } },

  // ------------------------------------------------------------------ Zahra (Desert Dancer)
  zahra_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1, a = aim.angle, T = p.hero.trait || {};
    const now = world.time || 0;
    p._zStep = now - (p._zLastT == null ? -9 : p._zLastT) > TN('zahra', 'basic', 'comboReset') ? 0 : ((p._zStep || 0) + 1) % 3;
    p._zLastT = now;
    let hs;
    if (p._zStep === 2) {
      hs = circle(world, p, p.x, p.y, b.spinR * k, b.spinDmg, { knockback: b.knockback * TN('zahra', 'basic', 'spinKnockbackMul'), color: F.main });
      slashFx(world, p.x, chestY(p), a, b.spinR * k, 210 * DEG, F.main, F.core, { dur: 0.26, width: 0.34, edge: F.alt, solid: 'rgba(90,30,6,0.35)' });
      slashFx(world, p.x, chestY(p), a + Math.PI, b.spinR * k * 0.95, 200 * DEG, F.alt, F.core, { dur: 0.24, width: 0.26, flip: true, sparks: false });
      world.fx.ring(p.x, p.y, 16, b.spinR * k, F.main, 0.22, 4);
      world.particles.burst('sandgrain', p.x, p.y - 20, 8, { r: 50 });
      sfx(world, 'slash', p.x, { pitch: 1.0, vol: 0.6 });
    } else {
      hs = arcHit(world, p, p.x, p.y, a, b.arc * DEG * k, b.range * k, b.dmg, { knockback: b.knockback, color: F.main });
      slashFx(world, p.x + Math.cos(a) * 6, chestY(p) + Math.sin(a) * 6, a, b.range * k, b.arc * DEG * k, F.main, F.core, { flip: p._zStep === 1, dur: 0.22, width: 0.3, edge: F.alt });
      sfx(world, 'slash', p.x, { pitch: 1.3 + Math.random() * 0.15, vol: 0.5 });
    }
    for (const t of hs) impactFx(world, t.x, midY(t), F.main, 0.7);
    if (hs.length) world.camera.kick(Math.cos(a), Math.sin(a), 2 + Math.min(3, hs.length));
    // Desert Rhythm: this swing's cooldown is shortened by the stacks built so far; a hit adds a stack
    if (T.id === 'desert_rhythm') {
      const r = p._zRhythm || (p._zRhythm = { n: 0, t: 0 });
      const n = r.t > 0 ? r.n : 0;
      if (n > 0 && p.attackCd > 0) p.attackCd /= 1 + n * (T.per || 0.05);
      if (hs.length) { r.n = Math.min(T.max || 5, n + 1); r.t = T.dur || 2; pips(world, p); }
    }
  } },
  zahra_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, a = aim.angle, ca = Math.cos(a), sa = Math.sin(a);
    const dur = b.dashT, sp = b.dist / dur, hits = new Set(), x0 = p.x, y0 = p.y, flip0 = p.facing < 0;
    if (Math.abs(ca) > 0.12) p.facing = ca > 0 ? 1 : -1;
    p.casting = Math.max(p.casting || 0, dur + TN('zahra', 'skill', 'castPad')); p.invuln = Math.max(p.invuln || 0, dur + TN('zahra', 'skill', 'invulnPad')); p.bashing = dur;
    mirage(world, p, x0, y0, b, F, ca < 0);
    sfx(world, 'dash', p.x, { pitch: 1.2, vol: 0.7 }); sfx(world, 'slash', p.x, { pitch: 1.4, vol: 0.5 });
    say(p, 'mirage', 0.3);
    spawnEffect(world, { x: p.x, y: p.y, life: dur, data: { after: 0, mid: false }, update(e, w, dt) {
      if (gone(p)) { e.t = e.life; return; }
      const ox = p.x, oy = p.y;
      p.x += ca * sp * dt; p.y += sa * sp * dt; w.clampToArena(p);
      const hs = lineHit(w, p, ox, oy, p.x, p.y, b.width, b.dmg, { exclude: hits, knockback: TN('zahra', 'skill', 'dashKnockback'), isSkill: true, color: F.main });
      for (const t of hs) { impactFx(w, t.x, midY(t), F.main, 0.9); w.particles.burst('spark', t.x, midY(t), 4, { colors: [F.main, F.alt, '#ffffff'], speed: 1 }); }
      if (!e.data.mid && e.t >= dur * TN('zahra', 'skill', 'midMirageAt')) { e.data.mid = true; mirage(w, p, p.x, p.y, b, F, !flip0); }
      e.data.after -= dt;
      if (e.data.after <= 0) { e.data.after = 0.025; w.fx.afterimage(`${p.hero.sprite}_1`, p.x, p.y, { h: p.height, flip: p.facing < 0, color: F.sand || F.main, dur: 0.3, alpha: 0.5 }); w.particles.emit('dust', p.x, p.y, { n: 1, colors: ['#e8c890', '#d8b070'] }); }
    }, end(e, w) {
      p.bashing = 0;
      if (gone(p)) return;
      streakFx(w, x0, y0, p.x, p.y, F.main, F.core, 40, 0.3);
      w.fx.ring(p.x, p.y, 8, 90, F.main, 0.24, 5);
    } });
  } },
  zahra_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx;
    say(p, 'sun', 1, 1.8, true);
    sunDance(world, p, b, F);
  } },
};
