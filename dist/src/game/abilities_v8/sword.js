// V8 Explore heroes, group "sword": ability implementations, same contract as src/game/abilities_v7.js
// ({ cast(world, player, aim) } on the strike frame). Merged into ABILITIES by src/game/abilities_v8/index.js.
// Numbers live in HEROES.<id>.stats (src/data/heroes_v8/sword.js); damage goes through combat.js (ATK / level / gear).
//   rook_basic     Cutlass Slash        alternating cutlass slashes; trait Flintlock Flourish: every trait.every-th swing
//                                       also fires a flintlock bullet (HeroProjectile 'bullet', pierce).
//   rook_skill     Boarding Rush        dash (dist / dur, stuns what it passes) + point-blank pistol blast (cone).
//   rook_ult       Ghost Ship Broadside (ultTarget) a spectral galleon sails over the aim point and fires `volleys`
//                                       broadsides of cannonballs (count total) that land in `area` (r, dmg, knockback).
//   sylas_basic    Leafblade            elven slash + leaves; trait Leafguard: a hit grows his leaf shield (p.shield).
//   sylas_skill    Thornward            thorn vines burst around him (r, dmg, root = stun), allies in allyR get a leaf
//                                       shield (shield x max HP for shieldDur s).
//   sylas_ult      Spirit Stag          (ultLine) a glowing stag charges `len` px (hitLine width: dmg, stun, knockback),
//                                       shields allies it passes, leaves a flower trail that heals bloomHps for bloomDur s.
//   hrolf_basic    Bearded Axe          heavy chop; trait Berserkergang: every kill (world 'kill' event) stacks +aspd /
//                                       +speed (buffs.aspd / buffs.speed) for trait.dur s, up to trait.max stacks.
//   hrolf_skill    Hurl Axe             spinning axe flies `range` px (pierces, hitLine) then returns to him (hits again).
//   hrolf_ult      Call of Valhalla     war horn (`horn` s), 3 aurora shockwaves (r, dmg, stun), `bolts` lightning
//                                       strikes on nearby monsters, allies in buffR get +dmg / +speed for buffDur s.
//   morgash_basic  Shadow Cleave        violet cleave; trait Unyielding Shadow: below trait.below HP x(1 + trait.dmg) on
//                                       all his damage and trait.steal of damage dealt healed (world 'damage' event).
//   morgash_skill  Shadow Step          blink up to `dist` (behind the monster nearest the aim point), X-slash (r, dmg,
//                                       stun); the shadow left behind bursts after cloneDelay s (cloneR, cloneDmg).
//   morgash_ult    Eclipse Reaper       (ultTarget) eclipse + void zone (r): tendrils slow, `slashes` phantom axe
//                                       slashes (hitLine slashW), then a giant shadow axe falls (dmg, stun, knockback).
// Trait hooks (Berserkergang kills, Unyielding Shadow lifesteal) are installed per World on the first cast of any of
// these abilities (kills / damage only ever happen after a cast), so no engine file needs a hero-specific branch.
import { spawnEffect } from '../entity.js';
import { hitArc, hitCircle, hitLine, applyStatus, powerCurve } from '../combat.js';
import { rng, easeOutCubic, easeInCubic } from '../../core/math.js';
import { TN } from '../kit_tune.js';
import { glow, rgba } from '../../core/render.js';
import { HeroProjectile, slashFx, impactFx, muzzleFx, smokeFx, zoneDisc, runeRing, sfx, handPos, floatLabel, hitPop } from '../abilities_fx.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2;
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const chestY = (p) => p.y - p.height * 0.42;
const gone = (a) => !a || a.dead || a.downed || a.out;
const hy = (t) => t.y - (t.height || 80) * 0.5;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

function buff(a, key, v, t) {
  const b = a.buffs && a.buffs[key];
  if (!b) return;
  b.v = Math.max(b.t > 0 ? b.v : 0, v); b.t = Math.max(b.t, t);
}
/** Clamp a ground point to at most `max` px from the hero. */
function reach(p, x, y, max) {
  const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
  if (d <= max) return { x, y };
  return { x: p.x + (dx / d) * max, y: p.y + (dy / d) * max };
}
/** Random point inside a circle; with chance `bias` snapped near a monster inside it. */
function pointIn(world, x, y, r, bias) {
  if (bias > 0 && rng.chance(bias)) {
    const list = world.enemiesInRadius(x, y, r);
    if (list.length) { const t = list[rng.int(0, list.length - 1)]; return { x: t.x + rng.range(-22, 22), y: t.y + rng.range(-14, 14) }; }
  }
  const a = rng.range(0, TAU), d = Math.sqrt(rng.next()) * r;
  return { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d };
}
/** Party heroes + CPU allies / summons (for buffs and shields). */
function friends(world) { return world.allies && world.allies.length ? world.players.concat(world.allies) : world.players; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** Quiet heal (no number spam; counts toward the healer's stats). */
function quietHeal(src, a, amt) {
  if (gone(a) || !(amt > 0) || a.hp >= a.maxHp) return 0;
  const v = Math.min(amt, a.maxHp - a.hp);
  a.hp += v;
  if (src && src.track && src.kind === 'player') src.track.heal = (src.track.heal || 0) + v;
  return v;
}

// ================================================================== traits (per-World hooks)
/** Unyielding Shadow damage multiplier (Morgash below trait.below HP). */
function shadowK(p) {
  const T = p.hero.trait || {};
  return T.id === 'unyielding_shadow' && p.maxHp > 0 && p.hp < p.maxHp * (T.below || 0.4) ? 1 + (T.dmg || 0.25) : 1;
}
/** Berserkergang: +aspd / +speed stacks on every kill. */
function berserk(world, p) {
  const T = p.hero.trait || {}, now = world.time || 0;
  const st = p._bsk || (p._bsk = { n: 0, until: 0 });
  st.n = st.until > now ? Math.min(T.max || 4, st.n + 1) : 1;
  st.until = now + (T.dur || 5);
  // stacks refresh together (same timer as the buffs; other heroes' bigger buffs win as usual)
  buff(p, 'aspd', st.n * (T.aspd || 0.08), T.dur || 5);
  buff(p, 'speed', st.n * (T.spd || 0.04), T.dur || 5);
  const F = p.hero.fx;
  if (st.n === 1 || st.n === (T.max || 4)) floatLabel(world, p, st.n >= (T.max || 4) ? 'ASPD MAX' : 'ASPD', F.main);
  world.particles.burst('ember', p.x, p.y - p.height * 0.6, 4 + st.n, { r: 22, speed: 1.4 });
  world.fx.ring(p.x, p.y, 10, 60 + st.n * 12, F.main, 0.3, 4);
  if (!p._bskFx || p._bskFx.dead) p._bskFx = berserkAura(world, p);
}
/** Little orange runes + flame ring at Hrolf's feet while Berserkergang stacks last (one per stack). */
function berserkAura(world, p) {
  const F = p.hero.fx;
  return spawnEffect(world, { x: p.x, y: p.y, life: 9999, sortBias: -3, update(e, w) {
    const st = p._bsk;
    if (gone(p) || !st || st.until <= (w.time || 0)) { e.t = e.life; return; }
    e.x = p.x; e.y = p.y;
  }, ground(e, ctx, w) {
    const st = p._bsk;
    if (gone(p) || !st) return;
    const left = Math.max(0, st.until - (w.time || 0)), k = Math.min(1, left * 2) * Math.min(1, e.t * 5);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(F.main, 0.55 * k); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 54, 20, 0, 0, TAU); ctx.stroke();
    for (let i = 0; i < st.n; i++) {
      const a = e.t * 1.6 + (i * TAU) / Math.max(1, st.n);
      drawRune(ctx, p.x + Math.cos(a) * 54, p.y + Math.sin(a) * 20, 9, i + 1, F.alt, 0.9 * k, 2.5);
    }
    ctx.restore();
  } });
}
function installHooks(world) {
  if (world._v8swordHooks || !world.events || !world.events.on) return;
  world._v8swordHooks = true;
  world.events.on('kill', (ev) => {
    const s = ev && ev.source;
    if (s && s.hero && s.hero.trait && s.hero.trait.id === 'berserkergang' && !gone(s)) berserk(world, s);
  });
  world.events.on('damage', (ev) => {
    const s = ev && ev.source, t = ev && ev.target;
    if (!s || !s.hero || !t || t.kind === 'player' || !(ev.amount > 0)) return;
    const T = s.hero.trait;
    if (!T || T.id !== 'unyielding_shadow' || gone(s) || shadowK(s) <= 1) return;
    if (quietHeal(s, s, ev.amount * (T.steal || 0.1)) > 0 && Math.random() < 0.35) {
      world.particles.emit('void', s.x + (Math.random() - 0.5) * 40, s.y - s.height * (0.3 + Math.random() * 0.5), { n: 2 });
    }
  });
}

// ================================================================== shared drawing
/** Leaf shape (local x = tip direction). */
function drawLeaf(ctx, x, y, s, rot, col, al, vein = true) {
  if (al <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(-s * 0.15, -s * 0.62, s, 0); ctx.quadraticCurveTo(-s * 0.15, s * 0.62, -s, 0); ctx.closePath();
  ctx.fillStyle = rgba(col, al); ctx.fill();
  if (vein) { ctx.strokeStyle = rgba('#ffffff', 0.5 * al); ctx.lineWidth = Math.max(1, s * 0.12); ctx.beginPath(); ctx.moveTo(-s * 0.85, 0); ctx.lineTo(s * 0.75, 0); ctx.stroke(); }
  ctx.restore();
}
/** Glowing Nordic rune (stroke glyphs) at x, y. */
const RUNES = [
  [[0, -1, 0, 1], [0, -1, 0.6, -0.45], [0, -0.35, 0.6, 0.15]],
  [[-0.45, 1, -0.45, -1], [-0.45, -1, 0.45, -0.35], [0.45, -0.35, 0.45, 1]],
  [[0, -1, 0, 1], [0, -0.5, 0.5, 0], [0.5, 0, 0, 0.5]],
  [[0, -1, 0, 1], [0, -0.1, -0.6, -0.75], [0, -0.1, 0.6, -0.75]],
  [[-0.55, -1, 0.55, 1], [0.55, -1, -0.55, 1]],
  [[0, -1, 0, 1], [-0.55, -0.6, 0.55, 0.6], [0.55, -0.6, -0.55, 0.6]],
  [[-0.4, -1, -0.4, 1], [0.4, -1, 0.4, 1], [-0.4, -0.2, 0.4, 0.3]],
  [[0, -1, 0, 1], [0, -1, -0.5, -0.5], [0, -1, 0.5, -0.5]],
];
function drawRune(ctx, x, y, sz, idx, col, al, w = 3) {
  if (al <= 0.01) return;
  const R = RUNES[((idx % RUNES.length) + RUNES.length) % RUNES.length];
  ctx.strokeStyle = rgba(col, al); ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath();
  for (const s of R) { ctx.moveTo(x + s[0] * sz, y + s[1] * sz); ctx.lineTo(x + s[2] * sz, y + s[3] * sz); }
  ctx.stroke();
}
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

// ================================================================== Rook: flintlock, boarding rush, ghost ship
/** Pistol position (screen) in Rook's off hand, pointing along ground angle a. */
function gunAt(p, a) {
  const f = p.facing || 1, h = p.height || 110;
  return { x: p.x + f * h * 0.16 + Math.cos(a) * 26, y: p.y + Math.sin(a) * 18, z: h * 0.47 };
}
/** A little flintlock drawn in Rook's hand for a moment (with recoil). */
function pistolFx(world, p, a, dur = 0.3) {
  return spawnEffect(world, { x: p.x, y: p.y + 260, life: dur, topLayer: true, render(e, ctx) {
    if (gone(p)) return;
    const g = gunAt(p, a), k = e.t / dur, fade = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    const sa = Math.atan2(Math.sin(a) * 0.8, Math.cos(a)), flip = Math.cos(sa) < 0 ? -1 : 1;
    ctx.save(); ctx.globalAlpha *= fade;
    ctx.translate(g.x - Math.cos(a) * 18, g.y - g.z); ctx.rotate(sa); ctx.scale(1.15, 1.15 * flip);
    ctx.rotate(k < 0.3 ? -Math.sin((k / 0.3) * Math.PI) * 0.45 : 0);   // recoil kick
    ctx.lineJoin = 'round'; ctx.strokeStyle = '#1a0c06'; ctx.lineWidth = 2.2;
    ctx.fillStyle = '#7a4420';   // wooden grip
    ctx.beginPath(); ctx.moveTo(-3, -3); ctx.lineTo(6, -3); ctx.quadraticCurveTo(1, 7, -5, 15); ctx.lineTo(-13, 13); ctx.quadraticCurveTo(-6, 6, -3, -3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9aa2ad'; ctx.fillRect(-2, -7, 30, 6); ctx.strokeRect(-2, -7, 30, 6);   // barrel
    ctx.fillStyle = '#e0b84a'; ctx.fillRect(22, -8, 4, 8); ctx.fillRect(-4, -8, 5, 8);   // brass bands
    ctx.fillStyle = '#4a4a54'; ctx.fillRect(-7, -12, 5, 6);   // hammer
    ctx.restore();
  } });
}
/** Fires the flintlock along a: bullet + flash + smoke + crack. */
function pistolShot(world, p, a, dmg, F, o = {}) {
  const g = gunAt(p, a), speed = o.speed || 1700, range = o.range || 720;
  pistolFx(world, p, a);
  world.add(new HeroProjectile({ x: g.x + Math.cos(a) * 14, y: g.y + Math.sin(a) * 8, z: g.z, angle: a, team: 'player', source: p, style: 'bullet', speed, dmg,
    color: F.alt, core: '#fff7dc', glow: 90, kind: 'phys', life: range / speed, radius: TN('rook', 'trait', 'bulletRadius'), pierce: o.pierce || 0, knockback: o.knockback || TN('rook', 'trait', 'bulletKnockback'),
    size: o.size || 1, onHit: hitPop(F.alt, 0.75) }));
  muzzleFx(world, g.x + Math.cos(a) * 16, g.y + Math.sin(a) * 8 - g.z, a, F.alt, o.size || 1);
  smokeFx(world, g.x + Math.cos(a) * 14, g.y + Math.sin(a) * 8, g.z, a, 0.55, { n: 5 });
  sfx(world, 'thunder', p.x, { pitch: 2.15 + Math.random() * 0.1, vol: 0.3, duck: false }); sfx(world, 'hit_heavy', p.x, { pitch: 1.6, vol: 0.26 });
}
/** Teal slipstream left by the Boarding Rush (follows Rook while dashing, then fades). */
function rushStreak(world, p, x0, y0, dashDur, F) {
  const life = dashDur + 0.28;
  return spawnEffect(world, { x: x0, y: y0, life, topLayer: true, data: { x1: p.x, y1: p.y }, update(e) {
    if (e.t <= dashDur && !gone(p)) { e.data.x1 = p.x; e.data.y1 = p.y; }
  }, render(e, ctx) {
    const d = e.data, fade = e.t <= dashDur ? 1 : 1 - (e.t - dashDur) / 0.28, h = p.height || 110;
    const ya = y0 - h * 0.45, yb = d.y1 - h * 0.45;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const [w, col, al] of [[52, F.main, 0.16], [22, F.main, 0.45], [7, '#ffffff', 0.8]]) {
      ctx.strokeStyle = rgba(col, al * fade); ctx.lineWidth = w * (0.6 + 0.4 * fade);
      ctx.beginPath(); ctx.moveTo(x0, ya); ctx.lineTo(d.x1, yb); ctx.stroke();
    }
    ctx.restore();
  } });
}
/** Golden cone of the point-blank pistol blast. */
function blastFx(world, p, a, arc, r, F) {
  const g = gunAt(p, a), x = g.x + Math.cos(a) * 14, y = g.y + Math.sin(a) * 8 - g.z, sa = Math.atan2(Math.sin(a) * 0.8, Math.cos(a));
  const streaks = [];
  for (let i = 0; i < 12; i++) streaks.push({ a: sa + (Math.random() - 0.5) * arc, l: r * (0.55 + Math.random() * 0.5), w: 2 + Math.random() * 3 });
  world.fx.light(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.4, r * 1.6, F.alt, 0.3, 1);
  return spawnEffect(world, { x, y: y + 300, life: 0.3, topLayer: true, render(e, ctx) {
    const k = e.t / 0.3, grow = easeOutCubic(Math.min(1, k * 3)), fade = 1 - k;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const R = r * (0.4 + 0.6 * grow);
    const gr = ctx.createRadialGradient(x, y, 4, x, y, R);
    gr.addColorStop(0, rgba('#ffffff', 0.9 * fade)); gr.addColorStop(0.25, rgba(F.alt, 0.75 * fade)); gr.addColorStop(0.7, rgba(F.red, 0.35 * fade)); gr.addColorStop(1, rgba(F.red, 0));
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, R, sa - arc / 2, sa + arc / 2); ctx.closePath(); ctx.fill();
    ctx.lineCap = 'round';
    for (const s of streaks) {
      const l0 = s.l * grow * 0.35, l1 = s.l * grow;
      ctx.strokeStyle = rgba('#fff2b0', 0.9 * fade); ctx.lineWidth = s.w;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(s.a) * l0, y + Math.sin(s.a) * l0); ctx.lineTo(x + Math.cos(s.a) * l1, y + Math.sin(s.a) * l1); ctx.stroke();
    }
    ctx.restore();
  } });
}

/**
 * Spectral pirate galleon in side view: x, y = keel point (screen), s = scale, dir = +1 sailing right / -1 left,
 * fire[i] (0..1) = gun-port flash per port. Mist waves, translucent hull with glowing planks, gold trim, glowing
 * tattered sails with a skull, rigging, a waving black flag and stern lanterns.
 */
const PORTS = [-82, -38, 6, 50, 94];
function drawShip(ctx, x, y, s, dir, t, al, F, fire) {
  if (al <= 0.01) return;
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 2.2) * 4); ctx.scale(s * dir, s); ctx.rotate(Math.sin(t * 1.7) * 0.03);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // spectral mist + foam under the keel
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 0, -120, 360, F.main, 0.4 * al);
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = rgba(i === 1 ? F.core : F.main, (0.55 - i * 0.14) * al); ctx.lineWidth = 7 - i * 2;
    ctx.beginPath();
    for (let xx = -230; xx <= 240; xx += 16) ctx.lineTo(xx, 10 + i * 11 + Math.sin(xx * 0.045 + t * 5 + i * 1.9) * (5 + i * 2));
    ctx.stroke();
  }
  // hull
  const hull = () => {
    ctx.beginPath();
    ctx.moveTo(-180, -76); ctx.lineTo(-124, -76); ctx.lineTo(-120, -52); ctx.lineTo(134, -52);
    ctx.quadraticCurveTo(172, -54, 198, -74);
    ctx.quadraticCurveTo(172, -18, 122, 0);
    ctx.quadraticCurveTo(0, 22, -142, 2);
    ctx.quadraticCurveTo(-172, -22, -180, -76);
    ctx.closePath();
  };
  ctx.globalCompositeOperation = 'source-over';
  hull(); ctx.fillStyle = rgba(F.dark, 0.82 * al); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  hull(); ctx.fillStyle = rgba(F.main, 0.12 * al); ctx.fill();
  ctx.strokeStyle = rgba(F.main, 0.85 * al); ctx.lineWidth = 3.5; ctx.stroke();
  // planks + gold trim
  ctx.strokeStyle = rgba(F.main, 0.4 * al); ctx.lineWidth = 2;
  for (const yy of [-30, -14]) { ctx.beginPath(); ctx.moveTo(-168, yy - 6); ctx.quadraticCurveTo(0, yy + 14, 150, yy - 8); ctx.stroke(); }
  ctx.strokeStyle = rgba(F.alt, 0.85 * al); ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-120, -50); ctx.lineTo(134, -50); ctx.quadraticCurveTo(172, -52, 198, -72); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-180, -74); ctx.lineTo(-124, -74); ctx.stroke();
  // stern windows + lantern
  for (let i = 0; i < 3; i++) { ctx.fillStyle = rgba(F.alt, (0.6 + 0.3 * Math.sin(t * 6 + i)) * al); ctx.fillRect(-170 + i * 14, -66, 8, 9); }
  glow(ctx, -184, -88, 30, F.alt, 0.8 * al);
  // gun ports (flash when firing)
  for (let i = 0; i < PORTS.length; i++) {
    const px = PORTS[i], f = fire ? fire[i] || 0 : 0;
    ctx.fillStyle = rgba(f > 0 ? '#fff2c0' : F.core, (0.35 + 0.6 * f) * al); ctx.fillRect(px - 7, -40, 14, 11);
    if (f > 0) {
      glow(ctx, px, -34, 70 * f, F.alt, 0.95 * al * f);
      ctx.fillStyle = rgba('#ffffff', 0.85 * f * al);
      ctx.beginPath(); ctx.ellipse(px, -18 + 12 * (1 - f), 9 * f, 26 * f, 0, 0, TAU); ctx.fill();
    }
  }
  // bowsprit + masts + yards
  ctx.strokeStyle = rgba(F.main, 0.9 * al); ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(196, -72); ctx.lineTo(256, -96); ctx.stroke();
  const MASTS = [[-74, 200], [16, 250], [104, 186]];
  for (const [mx, mh] of MASTS) { ctx.beginPath(); ctx.moveTo(mx, -52); ctx.lineTo(mx, -52 - mh); ctx.stroke(); }
  ctx.strokeStyle = rgba(F.core, 0.5 * al); ctx.lineWidth = 1.5;
  for (const [mx, mh] of MASTS) { ctx.beginPath(); ctx.moveTo(mx, -52); ctx.lineTo(mx, -52 - mh); ctx.stroke(); }
  // rigging
  ctx.strokeStyle = rgba(F.main, 0.32 * al); ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(256, -96); ctx.lineTo(104, -238); ctx.lineTo(16, -302); ctx.lineTo(-74, -252); ctx.lineTo(-178, -78);
  ctx.moveTo(196, -72); ctx.lineTo(104, -150); ctx.moveTo(-124, -76); ctx.lineTo(-74, -170);
  ctx.stroke();
  // sails: billowing, tattered, flickering
  for (let m = 0; m < MASTS.length; m++) {
    const [mx, mh] = MASTS[m];
    for (let j = 0; j < 2; j++) {
      const top = -52 - mh + 14 + j * mh * 0.47, bot = top + mh * (j ? 0.36 : 0.4), w = (j ? 56 : 46) * (m === 1 ? 1.12 : 1);
      const flick = 0.8 + 0.2 * Math.sin(t * 7 + m * 2 + j), bil = 22 + 6 * Math.sin(t * 3 + m + j);
      ctx.beginPath();
      ctx.moveTo(mx - w, top); ctx.lineTo(mx + w, top);
      ctx.quadraticCurveTo(mx + w + bil, (top + bot) / 2, mx + w * 0.95, bot);
      for (let z = 6; z >= 0; z--) ctx.lineTo(mx - w * 0.95 + (z / 6) * w * 1.9, bot + (z % 2 ? -10 : 2) + Math.sin(t * 9 + z + m) * 3);
      ctx.quadraticCurveTo(mx - w + bil * 0.6, (top + bot) / 2, mx - w, top);
      ctx.closePath();
      const gr = ctx.createLinearGradient(0, top, 0, bot);
      gr.addColorStop(0, rgba(F.main, 0.5 * al * flick)); gr.addColorStop(0.6, rgba(F.main, 0.28 * al * flick)); gr.addColorStop(1, rgba(F.main, 0.1 * al * flick));
      ctx.fillStyle = gr; ctx.fill();
      ctx.strokeStyle = rgba(F.main, 0.9 * al * flick); ctx.lineWidth = 3; ctx.stroke();
      glow(ctx, mx + bil * 0.3, (top + bot) / 2, w * 1.3, F.main, 0.22 * al * flick);
      ctx.strokeStyle = rgba(F.main, 0.95 * al); ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(mx - w - 6, top); ctx.lineTo(mx + w + 6, top); ctx.stroke();   // yard
      if (m === 1 && j === 1) {
        // glowing skull on the main sail
        const sx = mx + 10, sy = (top + bot) / 2;
        glow(ctx, sx, sy, 50, F.main, 0.5 * al);
        ctx.fillStyle = rgba(F.core, 0.75 * al);
        ctx.beginPath(); ctx.arc(sx, sy - 4, 15, 0, TAU); ctx.fill(); ctx.fillRect(sx - 9, sy + 6, 18, 10);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = rgba(F.dark, 0.9 * al);
        ctx.beginPath(); ctx.arc(sx - 6, sy - 4, 4.2, 0, TAU); ctx.arc(sx + 6, sy - 4, 4.2, 0, TAU); ctx.fill();
        ctx.fillRect(sx - 1.5, sy + 4, 3, 5);
        ctx.strokeStyle = rgba(F.core, 0.6 * al); ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(sx - 22, sy + 12); ctx.lineTo(sx + 22, sy + 30); ctx.moveTo(sx + 22, sy + 12); ctx.lineTo(sx - 22, sy + 30); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
      }
    }
  }
  // black flag on the main mast
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba('#0a0a12', 0.9 * al);
  ctx.beginPath(); ctx.moveTo(16, -302);
  for (let i = 0; i <= 6; i++) ctx.lineTo(16 - i * 9, -302 + Math.sin(t * 8 - i * 0.9) * 4 * (i / 6));
  for (let i = 6; i >= 0; i--) ctx.lineTo(16 - i * 9, -280 + Math.sin(t * 8 - i * 0.9) * 4 * (i / 6));
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.85 * al); ctx.beginPath(); ctx.arc(-12, -291 + Math.sin(t * 8 - 3) * 2, 3.6, 0, TAU); ctx.fill();
  ctx.restore();
}
/** Ghost Ship Broadside (rook_ult). */
function ghostShip(world, p, cx, cy, b, F) {
  const dir = cx >= p.x ? 1 : -1, life = b.life, S0 = 1;
  const shipX = (t) => cx - dir * 190 + dir * 380 * (t / life);
  const keelY = cy - 205;
  const balls = [], fire = [0, 0, 0, 0, 0];
  const per = Math.max(1, Math.round(b.count / b.volleys));
  world.fx.flashScreen('#bff8ee', 0.2, 0.14);
  world.fx.light(cx, cy - 120, b.area * 2.2, F.main, 0.6, 0.7);
  sfx(world, 'boss_roar', cx, { pitch: 0.55, vol: 0.4, duck: 0.8 }); sfx(world, 'holy', cx, { pitch: 0.5, vol: 0.45 });
  return spawnEffect(world, { x: cx, y: cy, life, topLayer: true, data: { v: 0, next: b.sail, mist: 0 }, update(e, w, dt) {
    const d = e.data;
    for (let i = 0; i < fire.length; i++) fire[i] = Math.max(0, fire[i] - dt * 4);
    // broadsides
    while (d.v < b.volleys && e.t >= d.next) {
      d.v++; d.next += b.gap;
      const sx = shipX(e.t);
      for (let i = 0; i < per; i++) {
        const port = (i * 2 + d.v) % PORTS.length, q = pointIn(w, cx, cy, b.area, TN('rook', 'ult', 'snapChance'));
        fire[port] = 1;
        const ox = sx + dir * PORTS[port] * S0, oy = keelY - 34 * S0;
        balls.push({ ox, oy, x: q.x, y: q.y, t: -i * TN('rook', 'ult', 'ballStagger'), hit: false });
        w.fx.telegraphCircle(q.x, q.y, b.r, b.flight + i * TN('rook', 'ult', 'ballStagger'), { color: F.main, team: 'player', alpha: 0.75 });
      }
      w.fx.light(sx, keelY - 40, 420, F.alt, 0.25, 1);
      w.shake(5, 0.2);
      smokeFx(w, sx, keelY + 40, 40, Math.PI / 2, 1.2, { n: 6, spread: 2.6, sortBias: 600 });
      sfx(w, 'thunder', cx, { pitch: 0.95, vol: 0.55 }); sfx(w, 'explosion', cx, { pitch: 1.5, vol: 0.45 });
    }
    // cannonballs in flight -> impacts
    let j = 0;
    for (const bl of balls) {
      bl.t += dt;
      if (!bl.hit && bl.t >= b.flight) {
        bl.hit = true;
        const hs = hitCircle(w, p, bl.x, bl.y, b.r, b.dmg, { knockback: b.knockback, kind: 'phys', isUlt: true, color: F.main });
        w.fx.ring(bl.x, bl.y, 10, b.r * 1.1, F.main, 0.3, 8);
        w.fx.ring(bl.x, bl.y, 6, b.r * 0.7, F.alt, 0.25, 5);
        w.fx.burst(bl.x, bl.y - 12, b.r * 0.7, F.main);
        w.fx.decal(bl.x, bl.y, b.r * 0.45, 'rgba(6,30,34,0.45)', 2.5);
        w.fx.light(bl.x, bl.y - 20, b.r * 2.6, F.main, 0.3, 0.95);
        w.particles.burst('spark', bl.x, bl.y - 18, 8, { colors: [F.alt, '#ffffff', F.main], speed: 1.3 });
        w.particles.burst('magic', bl.x, bl.y - 20, 6, { colors: [F.main, F.core], r: 20 });
        w.particles.burst('debris', bl.x, bl.y - 4, 3, { r: 16 });
        if (hs.length) w.hitstop(0.015);
        w.shake(3, 0.12);
        sfx(w, 'explosion', bl.x, { vol: 0.5, pitch: 1.1 + Math.random() * 0.25 });
      }
      if (bl.t < b.flight + 0.05) balls[j++] = bl;
    }
    balls.length = j;
    d.mist -= dt;
    if (d.mist <= 0) { d.mist = 0.05; w.particles.emit('magic', shipX(e.t) + (Math.random() - 0.5) * 380, keelY + Math.random() * 30, { n: 1, colors: [F.main, F.core], size: 0.9 }); }
  }, ground(e, ctx) {
    const k = Math.min(1, e.t * 5) * Math.min(1, (life - e.t) * 3);
    zoneDisc(ctx, cx, cy, b.area + b.r * 0.5, F.main, 0.7 * k, 4);
    runeRing(ctx, cx, cy, b.area + b.r * 0.5 - 14, e.t * 0.5, F.alt, 0.55 * k, 16);
  }, render(e, ctx) {
    const t = e.t, k = Math.min(1, t / 0.4) * Math.min(1, (life - t) / 0.5);
    const sx = shipX(t);
    // shadow of the ship + mist pool on the ground
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    softColumn(ctx, sx, keelY - 40, cy + 30, 150, F.main, F.dark, 0.18 * k);
    ctx.restore();
    drawShip(ctx, sx, keelY, S0, dir, t, k, F, fire);
    // cannonballs: arc from the ports to the ground
    ctx.save();
    for (const bl of balls) {
      if (bl.t < 0) continue;
      const u = Math.min(1, bl.t / b.flight);
      const pos = (v) => ({ x: bl.ox + (bl.x - bl.ox) * v, y: bl.oy + (bl.y - 14 - bl.oy) * v * v - Math.sin(Math.PI * v) * 60 });
      const c = pos(u), c0 = pos(Math.max(0, u - 0.22));
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(F.main, 0.35); ctx.lineWidth = 16;
      ctx.beginPath(); ctx.moveTo(c0.x, c0.y); ctx.lineTo(c.x, c.y); ctx.stroke();
      ctx.strokeStyle = rgba(F.core, 0.8); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo((c0.x + c.x) / 2, (c0.y + c.y) / 2); ctx.lineTo(c.x, c.y); ctx.stroke();
      glow(ctx, c.x, c.y, 34, F.main, 0.9);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#16232a'; ctx.strokeStyle = rgba(F.main, 0.95); ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(c.x, c.y, 9, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = rgba(F.core, 0.8); ctx.beginPath(); ctx.arc(c.x - 3, c.y - 3, 3, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }, lights(e, L) {
    const k = Math.min(1, e.t / 0.4) * Math.min(1, (life - e.t) / 0.5);
    L.add(shipX(e.t), keelY - 60, 520, { color: F.main, intensity: 0.75 * k, glow: 0.45 });
    L.add(cx, cy, b.area * 1.3, { color: F.main, intensity: 0.35 * k, glow: 0.2 });
    for (const bl of balls) if (bl.t > 0) L.add(bl.ox + (bl.x - bl.ox) * (bl.t / b.flight), bl.y - 40, 140, { color: F.main, intensity: 0.6, glow: 0.4 });
  } });
}

// ================================================================== Sylas: leaves, thorns, spirit stag
/** Fluttering glowing leaves bursting from (x, y). o {r, speed, up, life, colors} */
function leafBurst(world, x, y, n, F, o = {}) {
  const cols = o.colors || [F.main, '#9dff6a', '#3fc35a', F.alt];
  const L = [];
  for (let i = 0; i < n; i++) {
    const a = (o.angle != null ? o.angle + (Math.random() - 0.5) * (o.spread || 1.2) : Math.random() * TAU), sp = (o.speed || 160) * (0.5 + Math.random());
    L.push({ x: x + (Math.random() - 0.5) * (o.r || 10), y: y + (Math.random() - 0.5) * (o.r || 10), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7 - (o.up || 60),
      rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 12, s: 5 + Math.random() * 4, c: cols[i % cols.length], ph: Math.random() * TAU });
  }
  const life = o.life || 0.85;
  return spawnEffect(world, { x, y: y + 200, life, topLayer: true, update(e, w, dt) {
    const f = Math.exp(-2.6 * dt);
    for (const l of L) { l.vx *= f; l.vy = l.vy * f + 70 * dt; l.x += (l.vx + Math.sin(e.t * 7 + l.ph) * 30) * dt; l.y += l.vy * dt; l.rot += l.vr * dt; }
  }, render(e, ctx) {
    const k = e.t / life, a = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
    ctx.save();
    for (const l of L) {
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, l.x, l.y, l.s * 2.6, l.c, 0.35 * a);
      ctx.globalCompositeOperation = 'source-over'; drawLeaf(ctx, l.x, l.y, l.s, l.rot, l.c, 0.95 * a);
    }
    ctx.restore();
  } });
}
/** Leaf shield on an ally (p.shield; combat.js absorbs damage with it). mode 'set' = top up to amt, 'add' = add amt up
 *  to cap. The leaf part expires after `dur` s (refreshed by new leaves). Returns the shield added. */
function leafShield(world, a, amt, dur, F, mode = 'set', cap = Infinity) {
  if (gone(a) || !(amt > 0) || !(a.maxHp > 0)) return 0;
  const L = a._leaf || (a._leaf = { amt: 0, until: 0, fx: null, max: 0 });
  const now = world.time || 0;
  if (L.until <= now) L.amt = 0;
  L.amt = Math.min(L.amt, Math.max(0, a.shield || 0));
  const want = mode === 'add' ? Math.min(cap, L.amt + amt) : Math.max(L.amt, amt);
  const add = Math.max(0, want - L.amt);
  a.shield = (a.shield || 0) + add; L.amt += add; L.until = Math.max(L.until, now + dur); L.max = Math.max(L.max, L.amt);
  if (!L.fx || L.fx.dead) L.fx = leafAura(world, a, F);
  return add;
}
/** Orbiting glowing leaves + a soft green bubble while an actor's leaf shield lasts; removes the leftover when it ends. */
function leafAura(world, a, F) {
  return spawnEffect(world, { x: a.x, y: a.y, life: 9999, topLayer: true, data: { last: a.shield || 0, hitT: 0 }, update(e, w, dt) {
    const L = a._leaf, now = w.time || 0;
    if (!L) { e.t = e.life; return; }
    L.amt = Math.min(L.amt, Math.max(0, a.shield || 0));
    if (gone(a) || L.until <= now || L.amt < 0.5) {
      a.shield = Math.max(0, (a.shield || 0) - L.amt); L.amt = 0; L.max = 0;
      if (!gone(a)) leafBurst(w, a.x, a.y - (a.height || 100) * 0.5, 5, F, { r: 30, speed: 120 });
      e.t = e.life; return;
    }
    if ((a.shield || 0) < e.data.last - 0.5) { e.data.hitT = 0.25; w.particles.emit('spark', a.x, a.y - (a.height || 100) * 0.55, { n: 2, color: F.main }); }
    e.data.last = a.shield || 0; e.data.hitT -= dt;
    e.x = a.x; e.y = a.y;
  }, render(e, ctx, w) {
    const L = a._leaf;
    if (gone(a) || !L || !(L.amt > 0)) return;
    const h = (a.height || 100) * (a.scaleK || 1), cy = a.y - h * 0.5, now = w.time || 0;
    const left = L.until - now, k = Math.min(1, e.t * 6) * Math.min(1, left * 2), frac = Math.min(1, 0.45 + 0.55 * L.amt / Math.max(1, L.max));
    const hit = Math.max(0, e.data.hitT) * 4;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(F.main, (0.22 + 0.4 * hit) * k * frac); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(a.x, cy, h * 0.42, h * 0.56, 0, 0, TAU); ctx.stroke();
    glow(ctx, a.x, cy, h * 0.6, F.main, (0.12 + 0.25 * hit) * k * frac);
    const n = 6;
    for (let i = 0; i < n; i++) {
      const ang = e.t * 2.4 + (i * TAU) / n, lx = a.x + Math.cos(ang) * h * 0.42, ly = cy + Math.sin(ang) * h * 0.16 + Math.sin(e.t * 3 + i) * 5 - h * 0.05;
      glow(ctx, lx, ly, 14, F.main, 0.45 * k * frac);
      ctx.globalCompositeOperation = 'source-over';
      drawLeaf(ctx, lx, ly, 7, ang + Math.PI / 2, i % 2 ? '#7dff6a' : F.main, 0.95 * k * frac);
      ctx.globalCompositeOperation = 'lighter';
    }
    ctx.restore();
  } });
}
/** Glowing thorn vines erupting radially along the ground (Thornward): dark vine bodies on the ground, glowing
 *  outlines, thorns, budding tips and upright thorn spikes drawn above the lighting so they read day and night. */
function thornBloom(world, x, y, R, F) {
  const vines = [];
  for (let i = 0; i < 16; i++) vines.push({ a: (i / 16) * TAU + rng.range(-0.12, 0.12), l: R * rng.range(0.8, 1.06), ph: rng.range(0, TAU), amp: rng.range(8, 18), w: rng.range(8, 12) });
  const life = 1.1, N = 10;
  const pt = (v, u, L, t) => {
    const d = L * u, lat = Math.sin(u * 7 + v.ph + t * 3) * v.amp * u;
    return [x + Math.cos(v.a) * d - Math.sin(v.a) * lat, y + Math.sin(v.a) * d * 0.8 + Math.cos(v.a) * lat * 0.8];
  };
  const vinePath = (ctx, v, L, t) => {
    ctx.beginPath();
    for (let i = 0; i <= N; i++) { const q = pt(v, i / N, L, t); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
  };
  const K = (t) => {
    const k = t / life;
    return { grow: easeOutCubic(Math.min(1, k / 0.2)), fade: k < 0.6 ? 1 : Math.max(0, 1 - (k - 0.6) / 0.4) };
  };
  return spawnEffect(world, { x, y, life, sortBias: -4, ground(e, ctx) {
    const { grow, fade } = K(e.t);
    zoneDisc(ctx, x, y, R * grow, F.main, 0.9 * fade, 5);
    runeRing(ctx, x, y, R * 0.82 * grow, e.t * 0.8, F.alt, 0.75 * fade, 12);
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [col, extra, al] of [[F.dark, 5, 0.9], ['#3f9a3a', 0, 1]]) {
      ctx.strokeStyle = rgba(col, al * fade);
      for (const v of vines) { ctx.lineWidth = v.w + extra; vinePath(ctx, v, v.l * grow, e.t); ctx.stroke(); }
    }
    ctx.restore();
  }, top(e, ctx) {
    const { grow, fade } = K(e.t), k = e.t / life;
    if (fade <= 0) return;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = 'lighter';
    // glowing vine cores + flash ring
    for (const v of vines) {
      ctx.strokeStyle = rgba(F.main, 0.35 * fade); ctx.lineWidth = v.w + 8; vinePath(ctx, v, v.l * grow, e.t); ctx.stroke();
      ctx.strokeStyle = rgba('#d8ffc8', 0.85 * fade); ctx.lineWidth = 2.5; vinePath(ctx, v, v.l * grow, e.t); ctx.stroke();
    }
    if (k < 0.35) { ctx.strokeStyle = rgba(F.core, 0.8 * (1 - k / 0.35)); ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(x, y, R * grow, R * grow * 0.8, 0, 0, TAU); ctx.stroke(); }
    // thorns along the vines
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = rgba('#efffd8', 0.95 * fade);
    for (const v of vines) {
      const L = v.l * grow;
      for (let i = 2; i <= 8; i += 2) {
        const q = pt(v, i / 9, L, e.t), side = i % 4 ? 1 : -1, nx = -Math.sin(v.a) * side, ny = Math.cos(v.a) * side * 0.8;
        ctx.beginPath(); ctx.moveTo(q[0] - Math.cos(v.a) * 5, q[1] - Math.sin(v.a) * 4); ctx.lineTo(q[0] + nx * 14, q[1] + ny * 14 - 5); ctx.lineTo(q[0] + Math.cos(v.a) * 5, q[1] + Math.sin(v.a) * 4); ctx.closePath(); ctx.fill();
      }
    }
    // upright thorn spikes stab up at the vine tips, then sink; budding leaves on top
    const up = k < 0.12 ? easeOutCubic(k / 0.12) : k < 0.55 ? 1 : Math.max(0, 1 - (k - 0.55) / 0.3);
    for (const v of vines) {
      const tx = x + Math.cos(v.a) * v.l * grow, ty = y + Math.sin(v.a) * v.l * grow * 0.8;
      if (up > 0) {
        const hh = 58 * up * (v.w / 10), lean = Math.sin(v.ph) * 8;
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = rgba(F.dark, 0.95); ctx.beginPath(); ctx.moveTo(tx - 11, ty); ctx.lineTo(tx + lean, ty - hh - 4); ctx.lineTo(tx + 11, ty); ctx.closePath(); ctx.fill();
        ctx.fillStyle = rgba('#5fd85a', 1); ctx.beginPath(); ctx.moveTo(tx - 7, ty); ctx.lineTo(tx + lean, ty - hh); ctx.lineTo(tx + 7, ty); ctx.closePath(); ctx.fill();
        ctx.fillStyle = rgba('#d8ffc0', 0.9); ctx.beginPath(); ctx.moveTo(tx - 2, ty - 2); ctx.lineTo(tx + lean, ty - hh); ctx.lineTo(tx + 2, ty - 2); ctx.closePath(); ctx.fill();
      }
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, tx, ty - 10, 30, F.main, 0.7 * fade);
      ctx.globalCompositeOperation = 'source-over'; drawLeaf(ctx, tx, ty - 6, 9, v.a, '#8dff6a', 0.95 * fade);
    }
    ctx.restore();
  }, lights(e, L) { L.add(x, y - 20, R * 1.5, { color: F.main, intensity: 0.7 * Math.max(0, 1 - e.t / life), glow: 0.4 }); } });
}
/** Thorny vine coils around a rooted monster's legs while it is stunned. */
function rootFx(world, t, dur, F) {
  const r = Math.max(22, (t.r || 24) * 1.1);
  return spawnEffect(world, { x: t.x, y: t.y, life: dur, sortBias: 3, update(e) {
    if (t.dead || t._killed) { e.t = e.life; return; }
    e.x = t.x; e.y = t.y;
  }, render(e, ctx) {
    if (t.dead) return;
    const k = Math.min(1, e.t * 6) * Math.min(1, (e.life - e.t) * 4);
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const yy = t.y - 6 - i * 15, rx = r * (1 - i * 0.12), ry = rx * 0.32, sp = e.t * 2 + i;
      ctx.strokeStyle = rgba(F.dark, 0.9 * k); ctx.lineWidth = 7;
      ctx.beginPath(); ctx.ellipse(t.x, yy, rx, ry, 0, 0.05 + sp * 0.1, Math.PI - 0.05 + sp * 0.1); ctx.stroke();
      ctx.strokeStyle = rgba('#4fb84a', 0.95 * k); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(t.x, yy, rx, ry, 0, 0.05 + sp * 0.1, Math.PI - 0.05 + sp * 0.1); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(F.main, 0.6 * k); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(t.x, yy, rx, ry, 0, 0.3, Math.PI - 0.3); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      drawLeaf(ctx, t.x + rx * 0.8, yy + ry * 0.5, 5, 0.6 + i, '#8dff6a', 0.9 * k, false);
    }
    ctx.restore();
  } });
}
/**
 * Glowing spirit stag in side view: (x, y) = ground point under its body, s = scale, dir = +1 facing right, t = time
 * (gallop), al = alpha. Dark under-layer for readability on bright ground, additive emerald body with a pale core,
 * white rim light, branching antlers of light with leaf buds, glowing eye and trailing light-ribbon mane.
 */
function drawStag(ctx, x, y, s, dir, t, al, F) {
  if (al <= 0.01) return;
  const ph = t * 15, bob = -Math.abs(Math.sin(ph)) * 9;
  ctx.save(); ctx.translate(x, y); ctx.scale(s * dir, s); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const LEGS = [[30, 0], [20, 1.6], [-30, 0.8], [-40, 2.4]];
  const legs = (col, w) => {
    ctx.strokeStyle = col; ctx.lineWidth = w;
    for (const [hx, off] of LEGS) {
      const q = ph + off, sw = Math.sin(q), lift = Math.max(0, Math.cos(q));
      const kx = hx + sw * 14, ky = -38 - lift * 10 + bob * 0.5, fx = hx + sw * 26 + (hx > 0 ? 4 : -4), fy = -lift * 18;
      ctx.beginPath(); ctx.moveTo(hx, -70 + bob); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
    }
  };
  const ell = (cx, cy, rx, ry, r) => { ctx.moveTo(cx + Math.cos(r) * rx, cy + Math.sin(r) * rx); ctx.ellipse(cx, cy, rx, ry, r, 0, TAU); };
  const body = () => {
    ctx.beginPath();
    ell(0, -78 + bob, 50, 23, 0);
    ell(30, -82 + bob, 26, 27, 0);
    ell(-34, -80 + bob, 22, 22, 0);
    ctx.moveTo(34, -96 + bob); ctx.lineTo(52, -142 + bob); ctx.lineTo(68, -138 + bob); ctx.lineTo(54, -86 + bob); ctx.closePath();
    ell(66, -146 + bob, 17, 11, 0.35);
    ell(82, -136 + bob, 11, 6.5, 0.5);
  };
  const antler = (ox, alpha) => {
    const bx = 62 + ox, by = -154 + bob;
    const P = [[bx, by, bx - 4, by - 26, bx - 22, by - 60], [bx - 3, by - 22, bx + 14, by - 34, bx + 20, by - 46], [bx - 11, by - 42, bx, by - 58, bx + 6, by - 72],
      [bx - 18, by - 54, bx - 30, by - 66, bx - 40, by - 76], [bx - 21, by - 60, bx - 18, by - 76, bx - 12, by - 88]];
    for (const [w, col, a] of [[15, F.main, 0.4], [6, F.core, 1]]) {
      ctx.strokeStyle = rgba(col, a * alpha * al); ctx.lineWidth = w;
      ctx.beginPath();
      for (const c of P) { ctx.moveTo(c[0], c[1]); ctx.quadraticCurveTo(c[2], c[3], c[4], c[5]); }
      ctx.stroke();
    }
    for (const c of P.slice(1)) { glow(ctx, c[4], c[5], 14, F.alt, 0.7 * alpha * al); }
  };
  // light-ribbon mane trailing behind
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 10, -100 + bob, 170, F.main, 0.35 * al);
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = rgba(i === 1 ? F.core : F.main, (0.5 - i * 0.12) * al); ctx.lineWidth = 9 - i * 2;
    ctx.beginPath(); ctx.moveTo(50, -120 + bob + i * 10);
    for (let k = 1; k <= 10; k++) ctx.lineTo(50 - k * 22, -120 + bob + i * 10 + Math.sin(t * 10 - k * 0.7 + i) * (4 + k * 1.6) + k * 3);
    ctx.stroke();
  }
  // dark rim (readable on bright ground): strokes first, the fill covers the inner overlaps
  ctx.globalCompositeOperation = 'source-over';
  legs(rgba(F.dark, 0.8 * al), 14);
  body(); ctx.strokeStyle = rgba(F.dark, 0.75 * al); ctx.lineWidth = 10; ctx.stroke();
  antler(-10, 0.6);
  // spirit body: emerald rim + bright mint-white body
  legs(rgba(F.main, al), 9);
  legs(rgba('#eaffe0', 0.95 * al), 3.5);
  body(); ctx.strokeStyle = rgba(F.main, al); ctx.lineWidth = 5; ctx.stroke();
  const g = ctx.createLinearGradient(0, -175, 0, -55);
  g.addColorStop(0, rgba('#f6fff2', 0.97 * al)); g.addColorStop(0.55, rgba('#b8ffc0', 0.95 * al)); g.addColorStop(1, rgba(F.main, 0.95 * al));
  body(); ctx.fillStyle = g; ctx.fill();
  // glowing spots along the back
  ctx.fillStyle = rgba('#ffffff', 0.85 * al);
  for (const [sx, sy, sr] of [[-30, -92, 3.5], [-14, -96, 3], [2, -97, 3.5], [18, -95, 3], [-22, -84, 2.5], [8, -88, 2.5]]) { ctx.beginPath(); ctx.arc(sx, sy + bob, sr, 0, TAU); ctx.fill(); }
  // ear, tail, eye
  drawLeaf(ctx, 54, -158 + bob, 10, -2.5, '#b8ffb0', al);
  drawLeaf(ctx, -58, -92 + bob, 9, 2.6, '#b8ffb0', al);
  ctx.fillStyle = rgba(F.dark, al); ctx.beginPath(); ctx.arc(70, -149 + bob, 3, 0, TAU); ctx.fill();
  // bloom over the body
  ctx.globalCompositeOperation = 'lighter';
  body(); ctx.fillStyle = rgba(F.main, 0.22 * al); ctx.fill();
  glow(ctx, 70, -149 + bob, 14, '#ffffff', 0.9 * al);
  antler(0, 1);
  ctx.restore();
}
/** Spirit Stag (sylas_ult): charge along a, damage + stun + knockback, leaf shields for allies passed, flower trail. */
function spiritStag(world, p, a, b, F) {
  const ca = Math.cos(a), sa = Math.sin(a), dir = Math.abs(ca) > 0.2 ? (ca > 0 ? 1 : -1) : p.facing || 1;
  const x0 = p.x + ca * 30, y0 = p.y + sa * 20;
  const runT = b.len / b.speed, life = runT + b.bloomDur;
  const hit = new Set(), shielded = new Set(), flowers = [];
  const COL = [F.petal, '#ffffff', F.alt, '#c8a8ff'];
  world.fx.flashScreen('#e0ffd8', 0.2, 0.14);
  world.fx.light(x0, y0 - 80, 320, F.main, 0.5, 1);
  leafBurst(world, x0, y0 - 80, 12, F, { r: 40, speed: 220 });
  sfx(world, 'holy', p.x, { pitch: 0.65, vol: 0.6 }); sfx(world, 'boss_roar', p.x, { pitch: 1.7, vol: 0.3 });
  return spawnEffect(world, { x: x0, y: y0, life, topLayer: true, data: { hx: x0, hy: y0, sp: 0, run: 0, tick: TN('sylas', 'ult', 'bloomFirst'), step: 0, end: false }, update(e, w, dt) {
    const d = e.data;
    if (e.t <= runT + 1e-6) {
      const k = Math.min(b.len, b.speed * e.t), px = d.hx, py = d.hy;
      d.hx = x0 + ca * k; d.hy = y0 + sa * k * 0.92; e.x = d.hx; e.y = d.hy;
      const hs = hitLine(w, p, px, py, d.hx, d.hy, b.width, b.dmg, { exclude: hit, stun: b.stun, knockback: b.knockback, kx: ca, ky: sa, kind: 'phys', isUlt: true, color: F.main });
      for (const t of hs) {
        impactFx(w, t.x, hy(t), F.main, 1.3);
        w.particles.burst('hit', t.x, hy(t), 6, { colors: [F.main, '#ffffff', F.alt], speed: 1.1 });
      }
      if (hs.length) { w.hitstop(0.02); w.camera.kick(ca, sa, 4); }
      for (const al of friends(w)) {
        if (shielded.has(al) || gone(al) || Math.hypot(al.x - d.hx, al.y - d.hy) > b.allyW) continue;
        shielded.add(al);
        leafShield(w, al, al.maxHp * b.shield, b.shieldDur, F);
        leafBurst(w, al.x, al.y - (al.height || 100) * 0.5, 7, F, { r: 24 });
      }
      d.step += Math.hypot(d.hx - px, d.hy - py);
      while (d.step >= 30) {
        d.step -= 30;
        const off = (Math.random() - 0.5) * b.bloomW;
        flowers.push({ x: d.hx - sa * off, y: d.hy + ca * off * 0.8, t0: e.t, c: COL[flowers.length % COL.length], rot: Math.random() * TAU, s: 0.8 + Math.random() * 0.5 });
      }
      d.sp -= dt;
      if (d.sp <= 0) {
        d.sp = 0.02;
        w.particles.emit(Math.random() < 0.5 ? 'holy' : 'magic', d.hx + (Math.random() - 0.5) * 120, d.hy - 40 - Math.random() * 120, { n: 1, colors: [F.main, F.core, F.alt], size: 0.9 });
      }
      if (Math.random() < dt * 18) w.particles.emit('dust', d.hx - ca * 40, d.hy, { n: 1 });
      if (e.t + dt > runT && !d.end) {
        d.end = true;
        leafBurst(w, d.hx, d.hy - 90, 16, F, { r: 70, speed: 240, up: 90 });
        w.fx.ring(d.hx, d.hy, 10, 140, F.main, 0.35, 6);
      }
    }
    // flower trail heals allies standing in it
    d.tick -= dt;
    if (d.tick <= 0 && e.t > TN('sylas', 'ult', 'bloomDelay')) {
      d.tick += TN('sylas', 'ult', 'bloomTick');
      const vx = d.hx - x0, vy = d.hy - y0, l2 = vx * vx + vy * vy || 1, amt = b.bloomHps * TN('sylas', 'ult', 'bloomTick') * powerCurve(p);
      for (const al of friends(w)) {
        if (gone(al)) continue;
        const u = clamp01(((al.x - x0) * vx + (al.y - y0) * vy) / l2), qx = x0 + vx * u, qy = y0 + vy * u;
        if (Math.hypot(al.x - qx, al.y - qy) > b.bloomW * TN('sylas', 'ult', 'bloomHealW')) continue;
        if (quietHeal(p, al, amt) > 0 && Math.random() < 0.6) w.particles.emit('heal', al.x + (Math.random() - 0.5) * 30, al.y - (al.height || 100) * 0.5, { n: 1, size: 0.7 });
      }
    }
  }, ground(e, ctx) {
    const d = e.data, k = Math.min(1, (life - e.t) / 0.6);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(F.main, 0.12 * k); ctx.lineWidth = b.bloomW * 1.1;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(d.hx, d.hy); ctx.stroke();
    ctx.strokeStyle = rgba(F.main, 0.22 * k); ctx.lineWidth = b.bloomW * 0.45;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(d.hx, d.hy); ctx.stroke();
    for (const f of flowers) {
      const age = e.t - f.t0, bl = easeOutCubic(Math.min(1, age / 0.3)) * k * f.s;
      if (bl <= 0.02) continue;
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, f.x, f.y, 20 * bl, f.c, 0.55 * k);
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 5; i++) {
        const pa = f.rot + (i * TAU) / 5 + Math.sin(e.t * 2 + i) * 0.05;
        ctx.fillStyle = rgba(f.c, 0.9 * k);
        ctx.beginPath(); ctx.ellipse(f.x + Math.cos(pa) * 6 * bl, f.y + Math.sin(pa) * 4.5 * bl, 6 * bl, 3.6 * bl, pa, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = rgba(F.alt, k); ctx.beginPath(); ctx.arc(f.x, f.y, 2.6 * bl, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }, render(e, ctx) {
    const d = e.data, fadeIn = Math.min(1, e.t / 0.12), fadeOut = e.t <= runT ? 1 : Math.max(0, 1 - (e.t - runT) / 0.3);
    const al = fadeIn * fadeOut;
    if (al <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba(F.main, 0.18 * al);
    ctx.beginPath(); ctx.ellipse(d.hx, d.hy, b.width * 0.55, b.width * 0.2, 0, 0, TAU); ctx.fill();
    ctx.restore();
    drawStag(ctx, d.hx, d.hy, 0.95, dir, e.t, al, F);
  }, lights(e, L) {
    const d = e.data;
    if (e.t <= runT + 0.3) L.add(d.hx, d.hy - 90, 340, { color: F.main, intensity: 0.85, glow: 0.45 });
    L.add((x0 + d.hx) / 2, (y0 + d.hy) / 2, Math.max(160, Math.hypot(d.hx - x0, d.hy - y0) * 0.6), { color: F.main, intensity: 0.3 * Math.min(1, (life - e.t) / 0.6), glow: 0.15 });
  } });
}

// ================================================================== Hrolf: axe, horn, aurora
/** Bearded viking axe centred at its grip middle, head toward local +x. */
function drawAxe(ctx, x, y, rot, s, F, al) {
  if (al <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = rgba('#2a1406', al); ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(30, 0); ctx.stroke();
  ctx.strokeStyle = rgba('#8a5428', al); ctx.lineWidth = 5.5; ctx.beginPath(); ctx.moveTo(-33, 0); ctx.lineTo(30, 0); ctx.stroke();
  ctx.strokeStyle = rgba('#d0a050', al); ctx.lineWidth = 2;
  for (const bx of [-24, -14]) { ctx.beginPath(); ctx.moveTo(bx, -3); ctx.lineTo(bx + 3, 3); ctx.stroke(); }
  // bearded head
  const head = () => {
    ctx.beginPath(); ctx.moveTo(20, -6); ctx.lineTo(30, -12); ctx.quadraticCurveTo(44, -22, 50, -30);
    ctx.quadraticCurveTo(60, 0, 50, 30); ctx.quadraticCurveTo(38, 26, 30, 30); ctx.quadraticCurveTo(30, 14, 22, 8); ctx.closePath();
  };
  head(); ctx.fillStyle = rgba('#b9c2cc', al); ctx.fill(); ctx.strokeStyle = rgba('#1e2228', al); ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = rgba('#e8eef4', 0.9 * al); ctx.beginPath(); ctx.moveTo(48, -24); ctx.quadraticCurveTo(56, 0, 47, 24); ctx.lineTo(44, 20); ctx.quadraticCurveTo(51, 0, 45, -20); ctx.closePath(); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(F.main, 0.9 * al); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(50, -30); ctx.quadraticCurveTo(60, 0, 50, 30); ctx.stroke();
  drawRune(ctx, 36, 2, 6, 3, F.alt, 0.9 * al, 1.8);
  ctx.restore();
}
/** Hurl Axe (hrolf_skill): spinning axe out `range` px (pierce), then home back to Hrolf (pierce again). */
function hurlAxe(world, p, a, b, F) {
  const ca = Math.cos(a), sa = Math.sin(a), m = handPos(p, a), Z = 56;
  const x0 = m.x, y0 = m.y, outT = b.range / b.speed;
  const hitOut = new Set(), hitBack = new Set(), trail = [];
  world.fx.light(x0, y0 - Z, 220, F.main, 0.3, 0.8);
  return spawnEffect(world, { x: x0, y: y0, life: outT + TN('hrolf', 'skill', 'returnMaxT'), topLayer: true, data: { x: x0, y: y0, back: false, wh: 0, sp: 0, spin: Math.random() * TAU }, update(e, w, dt) {
    const d = e.data, px = d.x, py = d.y;
    d.spin += dt * 24 * (ca >= 0 ? 1 : -1);
    if (!d.back) {
      const k = Math.min(b.range, b.speed * e.t);
      d.x = x0 + ca * k; d.y = y0 + sa * k * 0.92;
      const hs = hitLine(w, p, px, py, d.x, d.y, b.width, b.dmg, { exclude: hitOut, knockback: b.knockback, kx: ca, ky: sa, kind: 'phys', isSkill: true, color: F.main });
      for (const t of hs) { impactFx(w, t.x, hy(t), F.main, 1.1); w.particles.burst('spark', t.x, hy(t), 6, { colors: [F.main, '#ffffff', F.alt] }); }
      if (hs.length) w.hitstop(0.015);
      if (e.t >= outT) { d.back = true; w.particles.burst('ember', d.x, d.y - Z, 6, { r: 16 }); }
    } else {
      if (gone(p)) { e.t = e.life; return; }
      const dx = p.x - d.x, dy = p.y - d.y, dd = Math.hypot(dx, dy), step = b.back * dt;
      if (dd <= step + TN('hrolf', 'skill', 'catchR')) {
        // caught!
        w.fx.ring(p.x, p.y, 10, 80, F.main, 0.25, 5);
        w.particles.burst('spark', p.x, p.y - p.height * 0.6, 8, { colors: [F.main, F.alt, '#ffffff'] });
        sfx(w, 'shield', p.x, { pitch: 1.4, vol: 0.4 });
        e.t = e.life; return;
      }
      d.x += (dx / dd) * step; d.y += (dy / dd) * step;
      const hs = hitLine(w, p, px, py, d.x, d.y, b.width, b.dmg, { exclude: hitBack, knockback: b.knockback * TN('hrolf', 'skill', 'returnKbMul'), kx: dx / dd, ky: dy / dd, kind: 'phys', isSkill: true, color: F.main });
      for (const t of hs) { impactFx(w, t.x, hy(t), F.main, 1.1); w.particles.burst('spark', t.x, hy(t), 6, { colors: [F.main, '#ffffff', F.alt] }); }
      if (hs.length) w.hitstop(0.015);
    }
    e.x = d.x; e.y = d.y;
    trail.push({ x: d.x, y: d.y - Z, a: d.spin }); if (trail.length > 7) trail.shift();
    d.wh -= dt;
    if (d.wh <= 0) { d.wh = 0.12; sfx(w, 'slash', d.x, { pitch: 0.55 + Math.random() * 0.1, vol: 0.35 }); }
    d.sp -= dt;
    if (d.sp <= 0) { d.sp = 0.03; w.particles.emit('ember', d.x + (Math.random() - 0.5) * 30, d.y - Z + (Math.random() - 0.5) * 30, { n: 1, size: 0.8 }); }
  }, render(e, ctx) {
    const d = e.data;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // motion-blur disc + ember trail
    ctx.strokeStyle = rgba(F.main, 0.3); ctx.lineWidth = 12;
    ctx.beginPath(); ctx.arc(d.x, d.y - Z, 56, 0, TAU); ctx.stroke();
    ctx.lineCap = 'round';
    for (let i = 1; i < trail.length; i++) {
      const k = i / trail.length;
      ctx.strokeStyle = rgba(F.main, 0.4 * k); ctx.lineWidth = 26 * k;
      ctx.beginPath(); ctx.moveTo(trail[i - 1].x, trail[i - 1].y); ctx.lineTo(trail[i].x, trail[i].y); ctx.stroke();
    }
    glow(ctx, d.x, d.y - Z, 70, F.main, 0.65);
    ctx.restore();
    // ghost copies (spin blur) + the axe
    drawAxe(ctx, d.x, d.y - Z, d.spin - 0.9 * Math.sign(ca || 1), 1.3, F, 0.25);
    drawAxe(ctx, d.x, d.y - Z, d.spin - 0.45 * Math.sign(ca || 1), 1.3, F, 0.45);
    drawAxe(ctx, d.x, d.y - Z, d.spin, 1.3, F, 1);
  }, lights(e, L) { L.add(e.data.x, e.data.y - Z, 220, { color: F.main, intensity: 0.75, glow: 0.4 }); } });
}
/** War horn raised to Hrolf's mouth while he blows it, with sound rings coming out of the bell. */
function hornFx(world, p, dur, F) {
  return spawnEffect(world, { x: p.x, y: p.y + 1, life: dur + 0.35, topLayer: true, render(e, ctx) {
    if (gone(p)) return;
    const k = e.t / (dur + 0.35), f = p.facing || 1, h = p.height || 110, fade = k < 0.8 ? 1 : 1 - (k - 0.8) / 0.2;
    const mx = p.x + f * h * 0.2, my = p.y - h * 0.66;
    ctx.save(); ctx.globalAlpha *= fade; ctx.translate(mx, my); ctx.scale(f, 1); ctx.rotate(-0.55 - Math.min(1, e.t * 6) * 0.25);
    // horn: tapered curve from mouthpiece to bell
    ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(0, -3); ctx.quadraticCurveTo(26, -20, 56, -8); ctx.lineTo(60, 14); ctx.quadraticCurveTo(28, 6, 0, 3); ctx.closePath();
    ctx.fillStyle = '#efe0bc'; ctx.fill(); ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = '#d8a83a'; ctx.lineWidth = 3.5;
    for (const u of [0.3, 0.62]) { const bx = 56 * u, by = -12 * u * (1 - u) * 3; ctx.beginPath(); ctx.moveTo(bx, by - 6 - u * 6); ctx.lineTo(bx + 1, by + 6 + u * 4); ctx.stroke(); }
    ctx.fillStyle = '#d8a83a'; ctx.beginPath(); ctx.ellipse(58, 3, 4, 12, 0.15, 0, TAU); ctx.fill();
    // sound rings
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const q = (e.t * 3 + i / 3) % 1, r = 14 + q * 70;
      ctx.strokeStyle = rgba(i === 1 ? F.aurora : F.alt, 0.8 * (1 - q)); ctx.lineWidth = 5 * (1 - q) + 1;
      ctx.beginPath(); ctx.arc(60, 3, r, -0.7, 0.7); ctx.stroke();
    }
    ctx.restore();
  } });
}
/** Aurora ribbons in the sky over Hrolf + a ring of glowing runes on the ground. */
function auroraFx(world, p, dur, F) {
  const cols = [F.aurora, F.alt, F.violet];
  return spawnEffect(world, { x: p.x, y: p.y, life: dur, sortBias: -4, update(e) { if (!gone(p)) { e.x = p.x; e.y = p.y; } }, ground(e, ctx) {
    const k = Math.min(1, e.t * 3) * Math.min(1, (dur - e.t) * 1.5);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12; i++) {
      const a = e.t * 0.6 + (i * TAU) / 12;
      drawRune(ctx, e.x + Math.cos(a) * 150, e.y + Math.sin(a) * 60, 13, i, cols[i % 3], 0.85 * k, 3.5);
    }
    ctx.strokeStyle = rgba(F.alt, 0.5 * k); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(e.x, e.y, 182, 74, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(e.x, e.y, 120, 46, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }, top(e, ctx) {
    const k = Math.min(1, e.t * 2) * Math.min(1, (dur - e.t) * 1.2);
    if (k <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const base = e.y - 300 - i * 46, col = cols[i], x0 = e.x - 460, x1 = e.x + 460;
      for (let xx = x0; xx <= x1; xx += 13) {
        const u = (xx - x0) / (x1 - x0), edge = Math.sin(u * Math.PI);
        const yb = base + Math.sin(xx * 0.011 + e.t * 1.3 + i * 2) * 26;
        const ht = 70 + 50 * Math.sin(xx * 0.023 - e.t * 2 + i) + 30 * Math.sin(xx * 0.05 + e.t * 3.1);
        const a = (0.24 + 0.16 * Math.sin(xx * 0.09 + e.t * 4 + i * 3)) * edge * k;
        const g = ctx.createLinearGradient(0, yb - ht, 0, yb);
        g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.7, rgba(col, a)); g.addColorStop(1, rgba('#ffffff', a * 0.8));
        ctx.strokeStyle = g; ctx.lineWidth = 13;
        ctx.beginPath(); ctx.moveTo(xx, yb - ht); ctx.lineTo(xx, yb); ctx.stroke();
      }
    }
    ctx.restore();
  }, lights(e, L) { L.add(e.x, e.y - 200, 640, { color: F.aurora, intensity: 0.45 * Math.min(1, (dur - e.t) * 1.2), glow: 0.3 }); } });
}

// ================================================================== Morgash: shadow step, eclipse
/** Big crossing X slash at (x, y) (screen), violet with a dark under-layer. */
function xSlashFx(world, x, y, size, F) {
  const life = 0.42;
  world.fx.light(x, y, size * 2.6, F.main, 0.35, 1);
  return spawnEffect(world, { x, y: y + 300, life, topLayer: true, render(e, ctx) {
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const t0 = i * 0.06, k = (e.t - t0) / 0.1;
      if (k <= 0) continue;
      const sweep = easeOutCubic(Math.min(1, k)), fade = e.t < 0.2 ? 1 : 1 - (e.t - 0.2) / (life - 0.2);
      const a = i ? -0.75 : 0.75, ux = Math.cos(a) * size, uy = Math.sin(a) * size;
      const ax = x - ux, ay = y - uy, bx = x - ux + 2 * ux * sweep, by = y - uy + 2 * uy * sweep;
      for (const [w, col, al, op] of [[30, F.ink, 0.7, 'source-over'], [20, F.alt, 0.7, 'lighter'], [11, F.main, 0.9, 'lighter'], [3, F.rim, 0.95, 'lighter']]) {
        ctx.globalCompositeOperation = op; ctx.strokeStyle = rgba(col, al * fade); ctx.lineWidth = w * (1 - 0.4 * (1 - fade));
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, bx, by, 40, F.main, 0.8 * fade);
    }
    ctx.restore();
  } });
}
/** Dark ribbon from the old position to the new one (shadow step trail). */
function shadowTrail(world, x0, y0, x1, y1, h, F) {
  const life = 0.4;
  for (let i = 0; i <= 8; i++) { const u = i / 8; world.particles.emit('shadow', x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - h * 0.5, { n: 1, size: 0.8 }); }
  return spawnEffect(world, { x: x0, y: y0, life, topLayer: true, render(e, ctx) {
    const k = 1 - e.t / life, ya = y0 - h * 0.5, yb = y1 - h * 0.5;
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(F.ink, 0.5 * k); ctx.lineWidth = 40 * k;
    ctx.beginPath(); ctx.moveTo(x0, ya); ctx.lineTo(x1, yb); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(F.main, 0.55 * k); ctx.lineWidth = 12 * k;
    ctx.beginPath(); ctx.moveTo(x0, ya); ctx.lineTo(x1, yb); ctx.stroke();
    ctx.strokeStyle = rgba(F.rim, 0.7 * k); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x0, ya); ctx.lineTo(x1, yb); ctx.stroke();
    ctx.restore();
  } });
}
/** Giant double-bit rune axe, head centre at the origin, haft along local +y (s = scale). */
function drawGiantAxe(ctx, x, y, s, rot, al, t, F) {
  if (al <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 0, 40, 210, F.main, 0.4 * al);
  ctx.globalCompositeOperation = 'source-over';
  // haft
  ctx.strokeStyle = rgba('#120818', al); ctx.lineWidth = 17; ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(0, 210); ctx.stroke();
  ctx.strokeStyle = rgba('#4a2c1c', al); ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(0, -38); ctx.lineTo(0, 208); ctx.stroke();
  ctx.strokeStyle = rgba(F.main, 0.9 * al); ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) { const yy = 40 + i * 26; ctx.beginPath(); ctx.moveTo(-6, yy); ctx.lineTo(6, yy + 8); ctx.stroke(); }
  ctx.fillStyle = rgba('#2a2238', al); ctx.beginPath(); ctx.moveTo(-9, 206); ctx.lineTo(0, 236); ctx.lineTo(9, 206); ctx.closePath(); ctx.fill();
  // two crescent blades
  for (const side of [1, -1]) {
    ctx.save(); ctx.scale(side, 1);
    const blade = () => {
      ctx.beginPath(); ctx.moveTo(8, -34); ctx.quadraticCurveTo(40, -60, 70, -74); ctx.quadraticCurveTo(122, 0, 70, 74);
      ctx.quadraticCurveTo(40, 56, 8, 34); ctx.quadraticCurveTo(30, 0, 8, -34); ctx.closePath();
    };
    blade();
    const g = ctx.createLinearGradient(8, 0, 110, 0);
    g.addColorStop(0, rgba('#1c1428', al)); g.addColorStop(0.7, rgba('#3a2e52', al)); g.addColorStop(1, rgba('#8a7ab0', al));
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = rgba('#07030c', al); ctx.lineWidth = 4; ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(F.rim, 0.85 * al); ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(70, -74); ctx.quadraticCurveTo(122, 0, 70, 74); ctx.stroke();
    // glowing rune cracks
    const pu = 0.7 + 0.3 * Math.sin(t * 9);
    ctx.strokeStyle = rgba(F.main, 0.95 * al * pu); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(26, -26); ctx.lineTo(50, -10); ctx.lineTo(40, 4); ctx.lineTo(66, 18); ctx.lineTo(56, 34); ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.7 * al * pu); ctx.lineWidth = 1.5; ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }
  ctx.fillStyle = rgba('#2a2238', al); ctx.beginPath(); ctx.ellipse(0, 0, 14, 40, 0, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 30, F.main, 0.9 * al);
  ctx.restore();
}
/** Eclipse Reaper (morgash_ult). */
function eclipseReaper(world, p, cx, cy, b, F) {
  const R = b.r, life = b.life, sunY = cy - 430, impactT = b.fallAt + b.fall;
  const tendrils = [], slashes = [];
  for (let i = 0; i < 13; i++) { const a = rng.range(0, TAU), d = Math.sqrt(rng.next()) * R * 0.85; tendrils.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.9, h: rng.range(80, 150), ph: rng.range(0, TAU), w: rng.range(15, 24), d0: rng.range(0, 0.3) }); }
  tendrils.sort((u, v) => u.y - v.y);
  const rays = [];
  for (let i = 0; i < 14; i++) rays.push({ a: (i / 14) * TAU, l: rng.range(0.7, 1.3), ph: rng.range(0, TAU) });
  world.fx.flashScreen('#1a0830', 0.35, 0.35);
  sfx(world, 'curse', cx, { pitch: 0.6, vol: 0.7 }); sfx(world, 'boss_roar', cx, { pitch: 0.55, vol: 0.45, duck: 0.8 });
  return spawnEffect(world, { x: cx, y: cy, life, sortBias: 0, data: { n: 0, slow: 0, slam: false, sp: 0 }, update(e, w, dt) {
    const d = e.data;
    // tendrils slow everything inside until the axe lands
    if (e.t < impactT) {
      d.slow -= dt;
      if (d.slow <= 0) {
        d.slow = TN('morgash', 'ult', 'slowTick');
        for (const en of w.enemiesInRadius(cx, cy, R)) {
          applyStatus(en, { slow: { amt: b.slow, dur: TN('morgash', 'ult', 'slowDur') } });
          if (Math.random() < 0.5) w.particles.emit('shadow', en.x + (Math.random() - 0.5) * 20, en.y - 8, { n: 1, size: 0.7 });
        }
      }
    }
    // phantom axe slashes
    while (d.n < b.slashes && e.t >= b.start + d.n * b.gap) {
      const a = rng.range(0, Math.PI) + d.n * 0.9, ux = Math.cos(a) * R * 0.98, uy = Math.sin(a) * R * 0.88;
      slashes.push({ t0: e.t, ux, uy });
      const hs = hitLine(w, p, cx - ux, cy - uy, cx + ux, cy + uy, b.slashW, b.slashDmg * shadowK(p), { knockback: TN('morgash', 'ult', 'slashKnockback'), kind: 'phys', isUlt: true, color: F.main });
      for (const t of hs) { impactFx(w, t.x, hy(t), F.main, 1); w.particles.emit('void', t.x, hy(t), { n: 4 }); }
      if (hs.length) w.hitstop(0.02);
      w.shake(4, 0.12);
      sfx(w, 'slash', cx, { pitch: 0.55 + d.n * 0.06, vol: 0.7 });
      d.n++;
    }
    if (!d.fallSnd && e.t >= b.fallAt) { d.fallSnd = true; sfx(w, 'thunder', cx, { pitch: 0.65, vol: 0.5 }); }
    // the giant axe lands
    if (!d.slam && e.t >= impactT) {
      d.slam = true;
      const hs = hitCircle(w, p, cx, cy, R, b.dmg * shadowK(p), { knockback: b.knockback, stun: b.stun, kind: 'phys', isUlt: true, heavy: true, color: F.main });
      for (const t of hs) w.particles.burst('hit', t.x, hy(t), 6, { colors: [F.main, '#ffffff', F.rim], speed: 1.2 });
      w.fx.flashScreen('#c8a0ff', 0.3, 0.38);
      w.shake(14, 0.45);
      w.fx.ring(cx, cy, 20, R * 1.2, F.main, 0.5, 16);
      w.fx.ring(cx, cy, 10, R * 0.8, F.rim, 0.4, 8);
      w.fx.ring(cx, cy, 30, R * 1.45, F.alt, 0.6, 5);
      w.fx.light(cx, cy - 40, R * 3, F.main, 0.6, 1);
      w.fx.decal(cx, cy, R * 0.6, 'rgba(14,4,26,0.55)', 4);
      w.particles.burst('shadow', cx, cy - 30, 18, { r: R * 0.5 });
      w.particles.burst('void', cx, cy - 40, 24, { r: R * 0.5, speed: 1.6 });
      w.particles.burst('debris', cx, cy - 8, 14, { r: R * 0.3 });
      sfx(w, 'explosion', cx, { pitch: 0.6, vol: 0.9 }); sfx(w, 'hit_heavy', cx, { pitch: 0.7, vol: 0.6 });
    }
    d.sp -= dt;
    if (d.sp <= 0 && e.t < impactT + 0.3) {
      d.sp = 0.035;
      const a = Math.random() * TAU, dd = Math.sqrt(Math.random()) * R;
      w.particles.emit(Math.random() < 0.6 ? 'void' : 'shadow', cx + Math.cos(a) * dd, cy + Math.sin(a) * dd - 6, { n: 1, size: 0.8 });
    }
  }, ground(e, ctx) {
    const t = e.t, k = Math.min(1, t * 4) * Math.min(1, (life - t) / 0.5);
    if (k <= 0) return;
    ctx.save();
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, R);
    g.addColorStop(0, rgba('#05010c', 0.62 * k)); g.addColorStop(0.75, rgba(F.dark, 0.45 * k)); g.addColorStop(1, rgba(F.dark, 0.1 * k));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(F.main, 0.85 * k); ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(F.main, 0.25 * k); ctx.lineWidth = 16;
    ctx.beginPath(); ctx.arc(cx, cy, R - 6, 0, TAU); ctx.stroke();
    for (let i = 0; i < 10; i++) { const a = t * 0.5 + (i * TAU) / 10; drawRune(ctx, cx + Math.cos(a) * R * 0.84, cy + Math.sin(a) * R * 0.84, 12, i + 3, F.rim, 0.75 * k, 3); }
    runeRing(ctx, cx, cy, R * 0.55, -t * 0.9, F.main, 0.6 * k, 10);
    // glowing cracks after the impact
    if (t >= impactT) {
      const c = Math.min(1, (t - impactT) * 5);
      ctx.strokeStyle = rgba(F.main, 0.9 * c * k); ctx.lineWidth = 4;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + 0.2;
        ctx.beginPath(); ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * R * 0.35, cy + Math.sin(a + 0.3) * R * 0.3);
        ctx.lineTo(cx + Math.cos(a + 0.15) * R * 0.75 * c, cy + Math.sin(a + 0.1) * R * 0.66 * c);
        ctx.stroke();
      }
    }
    ctx.restore();
  }, render(e, ctx) {
    // shadow tendrils rising out of the void
    const t = e.t, k = Math.min(1, (impactT + 0.4 - t) * 3);
    if (k <= 0) return;
    ctx.save(); ctx.lineCap = 'round';
    for (const td of tendrils) {
      const rise = easeOutCubic(clamp01((t - td.d0) / 0.4)) * k;
      if (rise <= 0.02) continue;
      const H = td.h * rise, N = 7;
      let px = td.x, py = td.y;
      for (let i = 1; i <= N; i++) {
        const u = i / N, x = td.x + Math.sin(td.ph + t * 3.2 + u * 3.5) * 22 * u, y = td.y - H * u;
        const w = td.w * (1 - u * 0.85);
        ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(F.ink, 0.92); ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(F.main, 0.8); ctx.lineWidth = Math.max(1.5, w * 0.3);
        ctx.beginPath(); ctx.moveTo(px - w * 0.3, py); ctx.lineTo(x - w * 0.3, y); ctx.stroke();
        px = x; py = y;
      }
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, px, py, 14, F.main, 0.7 * rise);
    }
    ctx.restore();
  }, top(e, ctx) {
    const t = e.t, k = Math.min(1, t / 0.4) * Math.min(1, (life - t) / 0.5);
    ctx.save(); ctx.lineCap = 'round';
    // eclipse: corona + rays + black disc + diamond-ring sparkle
    if (k > 0) {
      ctx.globalCompositeOperation = 'lighter';
      softColumn(ctx, cx, sunY + 40, cy + 20, 70, F.main, F.dark, 0.3 * k * (t < impactT ? 1 : 0.5));
      glow(ctx, cx, sunY, 230, F.main, 0.55 * k);
      glow(ctx, cx, sunY, 120, F.rim, 0.5 * k);
      for (const r of rays) {
        const a = r.a + t * 0.25, l = 70 + 70 * r.l * (0.75 + 0.25 * Math.sin(t * 5 + r.ph));
        ctx.fillStyle = rgba(F.main, 0.4 * k);
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(a - 0.1) * 64, sunY + Math.sin(a - 0.1) * 64); ctx.lineTo(cx + Math.cos(a) * (64 + l), sunY + Math.sin(a) * (64 + l)); ctx.lineTo(cx + Math.cos(a + 0.1) * 64, sunY + Math.sin(a + 0.1) * 64); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = rgba(F.rim, 0.95 * k); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(cx, sunY, 64, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = rgba('#040108', 0.97 * k); ctx.beginPath(); ctx.arc(cx, sunY, 61, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      const da = -0.8 + t * 0.4;
      glow(ctx, cx + Math.cos(da) * 64, sunY + Math.sin(da) * 64, 34, '#ffffff', 0.9 * k);
    }
    // phantom slashes
    for (const s of slashes) {
      const q = (t - s.t0) / 0.38;
      if (q >= 1) continue;
      const sweep = easeOutCubic(Math.min(1, q / 0.3)), fade = q < 0.3 ? 1 : 1 - (q - 0.3) / 0.7;
      const ax = cx - s.ux, ay = cy - s.uy - 40, bx = ax + 2 * s.ux * sweep, by = ay + 2 * s.uy * sweep;
      const mx = (ax + bx) / 2 - s.uy * 0.12, my = (ay + by) / 2 + s.ux * 0.12;
      for (const [w, col, al, op] of [[34, F.ink, 0.7, 'source-over'], [22, F.alt, 0.7, 'lighter'], [12, F.main, 0.9, 'lighter'], [3, F.rim, 0.95, 'lighter']]) {
        ctx.globalCompositeOperation = op; ctx.strokeStyle = rgba(col, al * fade); ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx, by); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, bx, by, 46, F.main, 0.8 * fade);
    }
    ctx.restore();
    // the giant axe: appears in the eclipse, swings and falls head-first, then sinks into the void
    if (t >= b.fallAt - 0.15) {
      const u = clamp01((t - b.fallAt) / b.fall), appear = clamp01((t - b.fallAt + 0.15) / 0.15);
      const headY = sunY + 20 + (cy - 30 - sunY - 20) * easeInCubic(u);
      const after = Math.max(0, t - impactT), fade = appear * Math.max(0, 1 - after / 0.7);
      const rot = Math.PI + (1 - u) * 0.7;
      drawGiantAxe(ctx, cx, headY + after * 30, 1.25, rot, fade, t, F);
      if (u < 1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; softColumn(ctx, cx, headY - 200, headY + 40, 50, F.core, F.main, 0.5 * appear); ctx.restore(); }
    }
  }, lights(e, L) {
    const k = Math.min(1, (life - e.t) / 0.5);
    L.add(cx, cy - 40, R * 1.3, { color: F.main, intensity: (e.t >= impactT ? 0.95 : 0.5) * k, glow: 0.4 });
    L.add(cx, sunY, 300, { color: F.main, intensity: 0.6 * k, glow: 0.5 });
  } });
}

// ================================================================== abilities
export const ABILITIES_V8_SWORD = {
  // ---------------------------------------------------------------- Rook (Pirate Swashbuckler)
  rook_basic: { cast(world, p, aim) {
    installHooks(world);
    const b = S(p).basic, F = p.hero.fx, T = p.hero.trait || {}, k = p.stats.arc || 1;
    const j = p._rkSide = p._rkSide ? 0 : 1;
    const arc = b.arc * DEG * k, range = b.range * k, a = aim.angle;
    const hs = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback, kind: 'phys' });
    slashFx(world, p.x + Math.cos(a) * 6, chestY(p) + Math.sin(a) * 8, a, range * 0.98, arc, '#dff8ff', F.core,
      { flip: j === 1, dur: 0.18, width: 0.3, edge: F.main, solid: 'rgba(6,34,46,0.42)' });
    if (hs.length) {
      world.camera.kick(Math.cos(a), Math.sin(a), 2 + Math.min(3, hs.length));
      for (const t of hs) impactFx(world, t.x, hy(t), F.main, 0.75);
    }
    sfx(world, 'slash', p.x, { pitch: 1.05 + Math.random() * 0.15, vol: 0.55 });
    // trait: Flintlock Flourish - every Nth swing also fires the pistol
    p._rkShots = ((p._rkShots || 0) + 1) % (T.every || 4);
    if (p._rkShots === 0) pistolShot(world, p, a, T.dmg || 16, F, { speed: T.speed, range: T.range, pierce: T.pierce });
  } },
  rook_skill: { cast(world, p, aim) {
    installHooks(world);
    const b = S(p).skill, F = p.hero.fx, a = aim.angle, ca = Math.cos(a), sa = Math.sin(a), sp = b.dist / b.dur;
    const hit = new Set();
    p.casting = b.dur + TN('rook', 'skill', 'castPad'); p.invuln = Math.max(p.invuln, b.dur + TN('rook', 'skill', 'invulnPad')); p.bashing = b.dur;
    if (Math.abs(ca) > 0.15) p.facing = ca > 0 ? 1 : -1;
    p.poseF = 3; p.poseT = b.dur + 0.24;
    world.particles.burst('dust', p.x, p.y, 8, { r: 16 });
    world.camera.kick(ca, sa, 5);
    sfx(world, 'dash', p.x, { pitch: 1.1 }); sfx(world, 'slash', p.x, { pitch: 0.8, vol: 0.7 });
    shout(p, 'board', 0.4);
    rushStreak(world, p, p.x, p.y, b.dur, F);
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, data: { after: 0 }, update(e, w, dt) {
      if (gone(p)) { e.t = e.life; return; }
      p.x += ca * sp * dt; p.y += sa * sp * dt; w.clampToArena(p);
      const hs = hitCircle(w, p, p.x + ca * 30, p.y + sa * 20, b.hitR, b.dmg, { stun: b.stun, exclude: hit, kx: ca, ky: sa, knockback: TN('rook', 'skill', 'rushKnockback'), isSkill: true, kind: 'phys', color: F.main });
      for (const t of hs) { impactFx(w, t.x, hy(t), F.main, 1.1); w.particles.burst('spark', t.x, hy(t), 6, { colors: [F.main, '#ffffff', F.alt] }); }
      if (hs.length) w.hitstop(0.02);
      e.data.after -= dt;
      if (e.data.after <= 0) { e.data.after = 0.035; w.fx.afterimage(`${p.hero.sprite}_3`, p.x, p.y, { h: p.height, flip: p.facing < 0, color: F.main, dur: 0.26, alpha: 0.5 }); }
      if (Math.random() < 0.7) w.particles.emit('dust', p.x - ca * 18, p.y, { n: 1 });
    }, end(e, w) {
      p.bashing = 0;
      if (gone(p)) return;
      // point-blank pistol blast at the end of the rush
      const arc = b.blastArc * DEG;
      const hs = hitArc(w, p, p.x, p.y, a, arc, b.blastR, b.blastDmg, { knockback: b.knockback, kind: 'phys', isSkill: true, heavy: true, color: F.alt });
      pistolFx(w, p, a, 0.4);
      blastFx(w, p, a, arc, b.blastR, F);
      const g = gunAt(p, a);
      muzzleFx(w, g.x + Math.cos(a) * 16, g.y + Math.sin(a) * 8 - g.z, a, F.alt, 1.7);
      smokeFx(w, g.x + Math.cos(a) * 20, g.y + Math.sin(a) * 10, g.z, a, 1.2, { n: 8 });
      for (const t of hs) { impactFx(w, t.x, hy(t), F.alt, 1.2); w.particles.burst('spark', t.x, hy(t), 6, { colors: [F.alt, '#ffffff', F.red] }); }
      w.shake(7 + Math.min(5, hs.length), 0.2);
      w.camera.kick(-ca, -sa, 6);
      sfx(w, 'thunder', p.x, { pitch: 1.6, vol: 0.5, duck: false }); sfx(w, 'explosion', p.x, { pitch: 1.7, vol: 0.4 });
    } });
  } },
  rook_ult: { cast(world, p, aim) {
    installHooks(world);
    const b = S(p).ult, F = p.hero.fx, c = reach(p, aim.x, aim.y, TN('rook', 'ult', 'castRange'));
    p.poseF = 2; p.poseT = 0.4;
    shout(p, 'broadside', 1, 1.8, true);
    ghostShip(world, p, c.x, c.y, b, F);
  } },

  // ---------------------------------------------------------------- Sylas (Elven Guardian)
  sylas_basic: { cast(world, p, aim) {
    installHooks(world);
    const b = S(p).basic, F = p.hero.fx, T = p.hero.trait || {}, k = p.stats.arc || 1;
    const j = p._syLSide = p._syLSide ? 0 : 1;
    const arc = b.arc * DEG * k, range = b.range * k, a = aim.angle;
    const hs = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback, kind: 'phys' });
    slashFx(world, p.x + Math.cos(a) * 6, chestY(p) + Math.sin(a) * 8, a, range * 0.98, arc, F.main, F.core,
      { flip: j === 1, dur: 0.22, width: 0.34, edge: F.alt, solid: 'rgba(10,46,18,0.4)' });
    const ea = a + (j ? -1 : 1) * arc * 0.45;
    leafBurst(world, p.x + Math.cos(ea) * range * 0.85, chestY(p) + Math.sin(ea) * range * 0.6, 3, F, { angle: ea, speed: 140, spread: 0.8, life: 0.7 });
    if (hs.length) {
      world.camera.kick(Math.cos(a), Math.sin(a), 2 + Math.min(3, hs.length));
      for (const t of hs) impactFx(world, t.x, hy(t), F.main, 0.8);
      // trait: Leafguard - each connecting swing grows his leaf shield
      if (T.id === 'leafguard') leafShield(world, p, p.maxHp * (T.per || 0.02), T.keep || 6, F, 'add', p.maxHp * (T.max || 0.15));
    }
    sfx(world, 'slash', p.x, { pitch: 1.15 + Math.random() * 0.1, vol: 0.5 });
  } },
  sylas_skill: { cast(world, p) {
    installHooks(world);
    const b = S(p).skill, F = p.hero.fx, x = p.x, y = p.y;
    p.poseF = 3; p.poseT = Math.max(p.poseT || 0, 0.3);
    const hs = hitCircle(world, p, x, y, b.r, b.dmg, { stun: b.stun, knockback: b.knockback, kind: 'phys', isSkill: true, color: F.main });
    for (const t of hs) { rootFx(world, t, b.stun * (1 - Math.min(0.9, t.ccResist || 0)), F); impactFx(world, t.x, hy(t), F.main, 0.9); }
    for (const al of friends(world)) {
      if (gone(al) || Math.hypot(al.x - x, al.y - y) > b.allyR) continue;
      leafShield(world, al, al.maxHp * b.shield, b.shieldDur, F);
      leafBurst(world, al.x, al.y - (al.height || 100) * 0.5, 6, F, { r: 20 });
      world.fx.ring(al.x, al.y, 8, 70, F.main, 0.4, 5);
    }
    thornBloom(world, x, y, b.r, F);
    world.fx.ring(x, y, 20, b.r, F.main, 0.4, 10);
    world.fx.ring(x, y, 20, b.allyR, F.alt, 0.5, 4);
    world.fx.light(x, y - 30, b.r * 2.2, F.main, 0.6, 0.9);
    world.particles.burst('holy', x, y - 40, 14, { colors: [F.main, F.core, F.alt], r: 50 });
    world.shake(6 + Math.min(5, hs.length), 0.2);
    if (hs.length) world.hitstop(0.035);
    sfx(world, 'holy', x, { pitch: 0.8, vol: 0.6 }); sfx(world, 'shield', x, { pitch: 1.2, vol: 0.5 }); sfx(world, 'hit_heavy', x, { pitch: 1.3, vol: 0.4 });
    shout(p, 'thorn', 0.35);
  } },
  sylas_ult: { cast(world, p, aim) {
    installHooks(world);
    const b = S(p).ult, F = p.hero.fx;
    p.poseF = 3; p.poseT = 0.4;
    shout(p, 'stag', 1, 1.8, true);
    spiritStag(world, p, aim.angle, b, F);
    world.shake(4, 0.2);
  } },

  // ---------------------------------------------------------------- Hrolf (Orc Viking)
  hrolf_basic: { cast(world, p, aim) {
    installHooks(world);
    const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1;
    const j = p._hrSide = p._hrSide ? 0 : 1;
    const arc = b.arc * DEG * k, range = b.range * k, a = aim.angle;
    const hs = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback, kind: 'phys' });
    slashFx(world, p.x + Math.cos(a) * 8, chestY(p) + Math.sin(a) * 10, a, range, arc, F.main, F.core,
      { flip: j === 1, dur: 0.24, width: 0.5, edge: '#ffd27a', solid: 'rgba(58,20,4,0.48)' });
    if (hs.length) {
      world.camera.kick(Math.cos(a), Math.sin(a), 3 + Math.min(4, hs.length));
      for (const t of hs) impactFx(world, t.x, hy(t), F.main, 0.9);
      world.particles.burst('dust', p.x + Math.cos(a) * range * 0.6, p.y + Math.sin(a) * range * 0.4, 3, { r: 20 });
    }
    sfx(world, 'slash', p.x, { pitch: 0.8 + Math.random() * 0.1, vol: 0.65 });
  } },
  hrolf_skill: { cast(world, p, aim) {
    installHooks(world);
    const b = S(p).skill, F = p.hero.fx;
    p.poseF = 3; p.poseT = Math.max(p.poseT || 0, 0.25);
    hurlAxe(world, p, aim.angle, b, F);
    world.camera.kick(Math.cos(aim.angle), Math.sin(aim.angle), 4);
    sfx(world, 'slash', p.x, { pitch: 0.65, vol: 0.8 }); sfx(world, 'dash', p.x, { pitch: 0.8, vol: 0.5 });
    shout(p, 'hurl', 0.3);
  } },
  hrolf_ult: { cast(world, p) {
    installHooks(world);
    const b = S(p).ult, F = p.hero.fx, cols = [F.aurora, F.alt, F.violet];
    p.casting = Math.max(p.casting || 0, b.horn); p.poseF = 0; p.poseT = b.horn;
    shout(p, 'horn', 1, 1.8, true);
    hornFx(world, p, b.horn, F);
    sfx(world, 'boss_roar', p.x, { pitch: 0.7, vol: 0.55, duck: 0.75 }); sfx(world, 'holy', p.x, { pitch: 0.5, vol: 0.5 });
    spawnEffect(world, { x: p.x, y: p.y, life: b.horn + b.waves * b.gap + TN('hrolf', 'ult', 'tailT'), data: { n: 0, next: b.horn, bolts: null, boltT: 0 }, update(e, w, dt) {
      const d = e.data;
      if (gone(p)) { e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      while (d.n < b.waves && e.t >= d.next) {
        const i = d.n++;
        d.next += b.gap;
        const hs = hitCircle(w, p, p.x, p.y, b.r, b.dmg, { kind: 'sound', stun: b.stun, knockback: TN('hrolf', 'ult', 'waveKnockback'), isUlt: true, heavy: i === b.waves - 1, color: cols[i % 3] });
        w.fx.ring(p.x, p.y, 40, b.r, cols[i % 3], 0.5, 18);
        w.fx.ring(p.x, p.y, 20, b.r * 0.78, '#ffffff', 0.4, 5);
        w.fx.light(p.x, p.y - 40, b.r * 1.7, cols[i % 3], 0.45, 1);
        w.particles.burst('magic', p.x, p.y - p.height * 0.7, 10, { colors: [cols[i % 3], '#ffffff'], r: 40 });
        w.shake(5 + i * 2 + Math.min(4, hs.length), 0.22);
        sfx(w, 'thunder', p.x, { pitch: 0.9 + i * 0.15, vol: 0.45 }); sfx(w, 'hit_heavy', p.x, { vol: 0.4, pitch: 0.8 });
        if (i === 0) {
          // allies: war cry buff
          for (const al of friends(w)) {
            if (gone(al) || Math.hypot(al.x - p.x, al.y - p.y) > b.buffR) continue;
            buff(al, 'dmg', b.buff, b.buffDur); buff(al, 'speed', b.spd, b.buffDur);
            floatLabel(w, al, 'ATK', '#ff8a5a');
            w.fx.ring(al.x, al.y, 8, 70, F.main, 0.4, 5);
          }
          w.fx.flashScreen('#c8ffe8', 0.25, 0.2);
          auroraFx(w, p, 3.4, F);
          const pool = w.enemiesInRadius(p.x, p.y, b.r * TN('hrolf', 'ult', 'boltRangeMul')).filter((en) => !en.dead);
          for (let k = pool.length - 1; k > 0; k--) { const r = rng.int(0, k); const tmp = pool[k]; pool[k] = pool[r]; pool[r] = tmp; }
          d.bolts = pool.slice(0, b.bolts);
        }
      }
      // lightning strikes, one after another
      if (d.bolts && d.bolts.length) {
        d.boltT -= dt;
        if (d.boltT <= 0) {
          d.boltT = TN('hrolf', 'ult', 'boltGap');
          const t = d.bolts.shift();
          if (t && !t.dead && !t._killed) {
            const col = cols[d.bolts.length % 3];
            w.fx.lightning(t.x + rng.range(-60, 60), t.y - 640, t.x, hy(t), col, 0.3);
            hitCircle(w, p, t.x, t.y, b.boltR, b.boltDmg, { kind: 'lightning', isUlt: true, color: col });
            w.fx.ring(t.x, t.y, 8, b.boltR * 1.3, col, 0.3, 5);
            w.shake(4, 0.1);
            sfx(w, 'thunder', t.x, { pitch: 1.3 + Math.random() * 0.3, vol: 0.4 });
          }
        }
      }
    } });
  } },

  // ---------------------------------------------------------------- Morgash (Shadow Orc)
  morgash_basic: { cast(world, p, aim) {
    installHooks(world);
    const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1, tm = shadowK(p);
    const j = p._mgSide = p._mgSide ? 0 : 1;
    const arc = b.arc * DEG * k, range = b.range * k, a = aim.angle;
    const hs = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg * tm, { knockback: b.knockback, kind: 'phys' });
    slashFx(world, p.x + Math.cos(a) * 8, chestY(p) + Math.sin(a) * 10, a, range, arc, F.main, F.core,
      { flip: j === 1, dur: 0.24, width: 0.44, edge: tm > 1 ? '#ff4a9a' : F.alt, solid: 'rgba(14,4,26,0.6)' });
    const ea = a + (j ? -1 : 1) * arc * 0.5;
    world.particles.emit('shadow', p.x + Math.cos(ea) * range * 0.9, chestY(p) + Math.sin(ea) * range * 0.6, { n: 2, size: 0.7 });
    if (hs.length) {
      world.camera.kick(Math.cos(a), Math.sin(a), 3 + Math.min(4, hs.length));
      for (const t of hs) { impactFx(world, t.x, hy(t), F.main, 0.9); world.particles.emit('void', t.x, hy(t), { n: 2 }); }
    }
    sfx(world, 'slash', p.x, { pitch: 0.78 + Math.random() * 0.1, vol: 0.62 });
  } },
  morgash_skill: { cast(world, p, aim) {
    installHooks(world);
    const b = S(p).skill, F = p.hero.fx, tm = shadowK(p);
    const sx = p.x, sy = p.y, h = p.height || 110, flip0 = p.facing < 0;
    const q = reach(p, aim.x, aim.y, b.dist);
    const tgt = world.nearestEnemy(q.x, q.y, TN('morgash', 'skill', 'snapR'));
    let dx = q.x, dy = q.y;
    if (tgt && Math.hypot(tgt.x - sx, tgt.y - sy) <= b.dist + TN('morgash', 'skill', 'snapExtra')) {
      const ux = tgt.x - sx, uy = tgt.y - sy, l = Math.hypot(ux, uy) || 1, off = b.behind + (tgt.r || 20);
      dx = tgt.x + (ux / l) * off; dy = tgt.y + (uy / l) * off * 0.8;
    }
    // the shadow left behind bursts after a moment
    world.fx.afterimage(`${p.hero.sprite}_0`, sx, sy, { h, flip: flip0, color: '#1a0830', dur: b.cloneDelay + 0.12, alpha: 0.85 });
    world.particles.burst('shadow', sx, sy - h * 0.5, 10, { r: 24 });
    spawnEffect(world, { x: sx, y: sy, life: b.cloneDelay, ground(e, ctx) {
      const k = e.t / b.cloneDelay;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(F.main, 0.7 * k); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(sx, sy, b.cloneR * (0.4 + 0.6 * k), 0, TAU); ctx.stroke();
      ctx.restore();
    }, end(e, w) {
      const hs = hitCircle(w, p, sx, sy, b.cloneR, b.cloneDmg * shadowK(p), { kind: 'dark', isSkill: true, knockback: TN('morgash', 'skill', 'cloneKnockback'), color: F.main });
      w.fx.ring(sx, sy, 10, b.cloneR * 1.15, F.main, 0.35, 10);
      w.fx.burst(sx, sy - 30, b.cloneR * 0.6, F.main);
      w.fx.light(sx, sy - 40, b.cloneR * 2.4, F.main, 0.35, 0.9);
      w.particles.burst('shadow', sx, sy - 40, 12, { r: 30 });
      w.particles.burst('void', sx, sy - 40, 12, { r: 30, speed: 1.4 });
      if (hs.length) w.hitstop(0.02);
      w.shake(5, 0.15);
      sfx(w, 'explosion', sx, { pitch: 1.6, vol: 0.45 });
    } });
    // step through the shadows
    p.x = dx; p.y = dy; world.clampToArena(p);
    p.vx = 0; p.vy = 0; p.invuln = Math.max(p.invuln, TN('morgash', 'skill', 'invulnDur'));
    const fx = tgt ? tgt.x : p.x + (p.x >= sx ? 60 : -60), fy = tgt ? tgt.y : p.y;
    if (Math.abs(fx - p.x) > 4) p.facing = fx >= p.x ? 1 : -1;
    p.aimAngle = Math.atan2(fy - p.y, fx - p.x);
    p.poseF = 3; p.poseT = 0.32;
    shadowTrail(world, sx, sy, p.x, p.y, h, F);
    world.fx.portal(p.x, p.y, 0.4, { size: 0.8, color: F.main });
    const hx = tgt ? (p.x + tgt.x) / 2 : p.x + Math.cos(p.aimAngle) * 60, hyy = tgt ? (p.y + tgt.y) / 2 : p.y + Math.sin(p.aimAngle) * 40;
    const hs = hitCircle(world, p, hx, hyy, b.r, b.dmg * tm, { stun: b.stun, knockback: TN('morgash', 'skill', 'knockback'), kind: 'phys', isSkill: true, heavy: true, color: F.main });
    xSlashFx(world, hx, hyy - h * 0.45, 92, F);
    for (const t of hs) { impactFx(world, t.x, hy(t), F.main, 1.3); world.particles.burst('void', t.x, hy(t), 6, { r: 14 }); }
    world.shake(7, 0.2);
    sfx(world, 'portal', sx, { pitch: 1.5, vol: 0.5 }); sfx(world, 'slash', p.x, { pitch: 0.7, vol: 0.8 }); sfx(world, 'curse', p.x, { pitch: 1.4, vol: 0.35 });
    shout(p, 'step', 0.35);
  } },
  morgash_ult: { cast(world, p, aim) {
    installHooks(world);
    const b = S(p).ult, F = p.hero.fx, c = reach(p, aim.x, aim.y, TN('morgash', 'ult', 'castRange'));
    p.poseF = 2; p.poseT = 0.5;
    shout(p, 'eclipse', 1, 1.8, true);
    eclipseReaper(world, p, c.x, c.y, b, F);
    world.shake(4, 0.2);
  } },
};
