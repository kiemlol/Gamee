// The boss pets' skills in battle (data/pet_skills.js; user 2026-11-04: one move of the pet's own boss, every 30 s). The pet casts by itself as soon as a foe is near, then every GAME_RULES.petSkillCd seconds.
// Same look family as the boss moves (game/boss_sig_fx.js) but built for the heroes' side: it only ever touches enemies, through hitCircle / hitLine with the hero as source, so a hit = hero page Damage (or M.Dmg) + GAME_RULES.petSkillDmg, like any hero skill.
// Solid colour first, then a thin additive core: pure additive light washes out on bright floors.
import { spawnEffect } from './entity.js';
import { hitCircle, hitLine } from './combat.js';
import { glowZone, pillar, meteor, glowWave, beamCharge, beamFire, vortex } from './boss_sig_fx.js';
import { sparkle, bloom } from './bosses_v4_fx.js';
import { sfx } from './enemy_ai.js';
import { assets } from '../core/assets.js';
import { rgba, roundRect } from '../core/render.js';
import { getLang } from '../core/i18n.js';
import { GAME_RULES } from '../data/config.js';
import { bambooShoot } from './bamboo_fx.js';
import { PET_SKILLS, petSkillIcon } from '../data/pet_skills.js';

const TAU = Math.PI * 2, SQ = 0.72;   // SQ: floor depth, as the boss lines use
const rule = (k, d) => (GAME_RULES[k] == null ? d : GAME_RULES[k]);
const col = (S, i) => S.c[i % S.c.length];
const on = (o) => o && !o.dead && !o.downed;
const foeOk = (e) => e && !e.dead && !e.untargetable && !e.invulnerable;
/** Living foes near (x, y), nearest first. */
export function foesNear(w, x, y, reach) { return (w.enemies || []).filter((e) => foeOk(e) && Math.hypot(e.x - x, e.y - y) <= reach).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)); }
const later = (w, x, y, time, fn) => spawnEffect(w, { x, y, life: time + 0.03, update(e, w2) { if (!e.fired && e.t >= time) { e.fired = true; fn(w2); } } });
/** The pet's owner hits: every damage of these skills goes through here. */
const opts = (S, i, o) => Object.assign({ isSkill: true, proc: true, color: col(S, i), noHitstop: true }, o);
const zap = (w, pet, S, x, y, r, i = 0, o) => { const O = pet.owner; if (!O || O.dead) return []; return hitCircle(w, O, x, y, r, rule('petSkillDmg', 30), opts(S, i, o)); };
const zapLine = (w, pet, S, x0, y0, x1, y1, W, i = 0) => { const O = pet.owner; if (!O || O.dead) return []; return hitLine(w, O, x0, y0, x1, y1, W, rule('petSkillDmg', 30), opts(S, i)); };
/** Where the i-th drop of a move lands: on the foes in turn, a little off each time. */
const spot = (w, pet, i, jit = 50) => {
  const L = foesNear(w, pet.x, pet.y, 1000), t = L[i % Math.max(1, L.length)];
  const x = t ? t.x : pet.x + (pet.facing || 1) * (120 + i * 40), y = t ? t.y : pet.y;
  return [x + (Math.random() - 0.5) * jit * 2, y + (Math.random() - 0.5) * jit, t];
};

// ---- drawn shots
function lens(ctx, L, W) { ctx.beginPath(); ctx.moveTo(-L, 0); ctx.quadraticCurveTo(0, -W, L, 0); ctx.quadraticCurveTo(0, W, -L, 0); ctx.closePath(); }
function crescent(ctx, R) { ctx.beginPath(); ctx.arc(0, 0, R, -1.15, 1.15); ctx.quadraticCurveTo(R * 0.42, 0, R * Math.cos(1.15), -R * Math.sin(1.15)); ctx.closePath(); }
/** One flying shot, see-through and glowing. (x, y) centre, a direction, R size, c0 colour, c1 light colour, t time. */
export function drawShot(ctx, kind, x, y, a, R, c0, c1, t = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  const light = (fn) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; fn(); ctx.restore(); };
  const halo = () => { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 1.5); g.addColorStop(0, rgba(c0, 0.5)); g.addColorStop(1, rgba(c0, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 1.5, 0, TAU); ctx.fill(); };
  switch (kind) {
    case 'arrow': { const g = ctx.createLinearGradient(-R * 3.2, 0, R, 0); g.addColorStop(0, rgba(c0, 0)); g.addColorStop(1, rgba(c0, 0.85)); ctx.fillStyle = g; lens(ctx, R * 2.1, R * 0.32); ctx.translate(-R * 1.1, 0); ctx.fill(); ctx.translate(R * 1.1, 0); ctx.fillStyle = c0; ctx.translate(R * 0.75, 0); lens(ctx, R * 0.62, R * 0.34); ctx.fill(); light(() => { ctx.fillStyle = c1; lens(ctx, R * 0.42, R * 0.14); ctx.fill(); }); break; }
    case 'sword': { ctx.fillStyle = rgba(c0, 0.75); lens(ctx, R * 2.2, R * 0.34); ctx.fill(); light(() => { ctx.fillStyle = c1; lens(ctx, R * 1.8, R * 0.13); ctx.fill(); }); break; }
    case 'blade': { halo(); ctx.fillStyle = rgba(c0, 0.82); crescent(ctx, R * 1.15); ctx.fill(); light(() => { ctx.fillStyle = rgba(c1, 0.8); ctx.scale(0.86, 0.72); crescent(ctx, R * 1.15); ctx.fill(); }); break; }
    case 'axe': { ctx.rotate(t * 16); halo(); ctx.strokeStyle = rgba(c0, 0.9); ctx.lineWidth = R * 0.14; ctx.beginPath(); ctx.moveTo(-R * 0.75, 0); ctx.lineTo(R * 0.75, 0); ctx.stroke(); for (const s of [1, -1]) { ctx.save(); ctx.scale(s, s); ctx.translate(R * 0.3, 0); ctx.rotate(0.05); ctx.fillStyle = rgba(c0, 0.85); crescent(ctx, R * 0.72); ctx.fill(); light(() => { ctx.fillStyle = rgba(c1, 0.7); ctx.scale(0.84, 0.66); crescent(ctx, R * 0.72); ctx.fill(); }); ctx.restore(); } break; }
    case 'club': { ctx.rotate(t * 12); halo(); ctx.fillStyle = rgba(c0, 0.9); lens(ctx, R * 1.15, R * 0.42); ctx.fill(); light(() => { ctx.fillStyle = rgba(c1, 0.6); lens(ctx, R * 0.85, R * 0.16); ctx.fill(); }); break; }
    case 'feather': case 'leaf': { ctx.rotate(Math.sin(t * 9) * 0.25); halo(); ctx.fillStyle = rgba(c0, 0.85); lens(ctx, R * 1.25, R * 0.5); ctx.fill(); ctx.strokeStyle = rgba(c1, 0.95); ctx.lineWidth = Math.max(1.5, R * 0.07); ctx.beginPath(); ctx.moveTo(-R * 1.05, 0); ctx.lineTo(R * 1.05, 0); ctx.stroke(); light(() => { ctx.fillStyle = rgba(c1, 0.5); lens(ctx, R * 0.75, R * 0.2); ctx.fill(); }); break; }
    case 'bubble': { halo(); ctx.fillStyle = rgba(c0, 0.22); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); ctx.strokeStyle = rgba(c0, 0.9); ctx.lineWidth = Math.max(2, R * 0.1); ctx.stroke(); ctx.rotate(-a); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(-R * 0.36, -R * 0.42, R * 0.22, R * 0.13, -0.6, 0, TAU); ctx.fill(); break; }
    case 'star': { ctx.rotate(-a + t * 3); halo(); sparkle(ctx, 0, 0, R * 1.5, c0, 0.95); sparkle(ctx, 0, 0, R * 0.8, c1, 1); break; }
    default: { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 1.5); g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, c1); g.addColorStop(0.6, rgba(c0, 0.75)); g.addColorStop(1, rgba(c0, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 1.5, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
}
/** A shot flying along `a`, through foes (each once). */
function shot(w, pet, S, i, x, y, a, o) {
  const hit = new Set(), vx = Math.cos(a) * o.speed, vy = Math.sin(a) * o.speed * SQ; let X = x, Y = y;
  spawnEffect(w, { x, y, life: o.life, topLayer: true,
    update(e, w2, dt) { X += vx * dt; Y += vy * dt; e.x = X; e.y = Y; for (const t of zap(w2, pet, S, X, Y - 10, o.R, i, { exclude: hit })) hit.add(t); },
    top(e, ctx) { ctx.save(); ctx.globalAlpha *= Math.min(1, (o.life - e.t) * 6); drawShot(ctx, S.shot, X, Y - 10, a, o.R * 1.55, col(S, i), col(S, i + 1), e.t); ctx.restore(); } });
}
/** A shot that chases one foe and ends on it. */
function seeker(w, pet, S, i, x, y, t0, o) {
  let X = x, Y = y, a = (i / Math.max(1, S.n)) * TAU, tgt = t0;
  spawnEffect(w, { x, y, life: 3, topLayer: true,
    update(e, w2, dt) {
      if (!foeOk(tgt)) tgt = foesNear(w2, X, Y, 1200)[0];
      if (!tgt) { e.dead = true; return; }
      const want = Math.atan2(tgt.y - 20 - Y, tgt.x - X); let d = ((want - a + Math.PI * 3) % TAU) - Math.PI; a += Math.max(-1, Math.min(1, d)) * Math.min(1, dt * (3 + e.t * 12));
      X += Math.cos(a) * o.speed * dt; Y += Math.sin(a) * o.speed * dt; e.x = X; e.y = Y;
      if (Math.hypot(tgt.x - X, tgt.y - 20 - Y) < o.R + (tgt.r || 0)) {
        e.dead = true; const hits = zap(w2, pet, S, tgt.x, tgt.y, o.R + 20, i); bloom(w2, X, Y, 44, col(S, i), 8); sfx(w2, 'hit', X, { vol: 0.3, pitch: 1.3 });
        if (S.chain) { const next = foesNear(w2, tgt.x, tgt.y, 340).find((q) => q !== tgt); if (next) { zap(w2, pet, S, next.x, next.y, 30, i); lightning(w2, tgt.x, tgt.y - 30, next.x, next.y - 30, col(S, i), col(S, i + 1)); } }
        void hits;
      }
    },
    top(e, ctx) { drawShot(ctx, S.shot, X, Y, a, o.R * 1.4, col(S, i), col(S, i + 1), e.t); } });
}
/** A jagged bolt from a to b. */
function lightning(w, x0, y0, x1, y1, c0, c1, life = 0.28, W = 7) {
  const n = 7, pts = []; for (let i = 0; i <= n; i++) { const u = i / n, off = i === 0 || i === n ? 0 : (Math.random() - 0.5) * 46; pts.push([x0 + (x1 - x0) * u + off, y0 + (y1 - y0) * u + off * 0.3]); }
  spawnEffect(w, { x: x1, y: y1, life, topLayer: true, top(e, ctx) {
    const m = 1 - e.t / life; ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; const line = () => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); };
    ctx.strokeStyle = rgba(c0, 0.85 * m); ctx.lineWidth = W * 1.9; line(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(c1, m); ctx.lineWidth = W * 0.8; line(); ctx.strokeStyle = `rgba(255,255,255,${m})`; ctx.lineWidth = W * 0.3; line(); ctx.restore();
  } });
}
/** A glowing ribbon along a line on the floor. Rainbow moves get one band per colour. */
function ribbon(w, S, x0, y0, x1, y1, W, life = 0.7) {
  spawnEffect(w, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, life, ground(e, ctx) {
    const m = 1 - e.t / life, a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0), n = S.c.length, bw = (W * 0.8) / n;
    ctx.save(); ctx.translate(x0, y0); ctx.rotate(a);
    S.c.forEach((c, i) => { ctx.fillStyle = rgba(c, 0.62 * m); ctx.beginPath(); ctx.moveTo(0, -W * 0.4 + i * bw); ctx.lineTo(L, -W * 0.4 + i * bw); ctx.lineTo(L, -W * 0.4 + (i + 1) * bw); ctx.lineTo(0, -W * 0.4 + (i + 1) * bw); ctx.fill(); });
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,255,255,${0.4 * m})`; ctx.beginPath(); ctx.ellipse(L / 2, 0, L / 2, W * 0.1, 0, 0, TAU); ctx.fill(); ctx.restore();
  } });
}
/** A sprite rising from or falling to (x, y) with a glow: rocks and ice. */
function spritePop(w, base, x, y, h, time, fall) {
  const id = base + Math.floor(Math.random() * 3); if (!assets.has(id)) return; const img = assets.img(id), k = h / img.height, tilt = (Math.random() - 0.5) * 0.3;
  spawnEffect(w, { x, y, life: time, topLayer: true, top(e, ctx) {
    const u = Math.min(1, e.t / time), yy = fall ? y - (1 - u) * (1 - u) * 760 : y, sc = fall ? 1 : Math.min(1, u * 5), al = fall ? 1 : Math.min(1, (1 - u) * 3);
    ctx.save(); ctx.globalAlpha *= al; ctx.translate(x, yy); ctx.rotate(fall ? u * 3 : tilt); ctx.scale(k * sc, k * sc); ctx.drawImage(img, -img.width / 2, fall ? -img.height / 2 : -img.height); ctx.restore();
  } });
}
/** A soft glowing patch on the floor that hurts while it lasts. */
function pool(w, pet, S, i, x, y) {
  const ticks = S.hits, gap = S.time / ticks; let k = 0;
  glowZone(w, x, y, S.r, 0.5, col(S, i));
  spawnEffect(w, { x, y, life: S.time, update(e, w2) {
    if (e.t >= k * gap + 0.4 && k < ticks) { k++; zap(w2, pet, S, x, y, S.r, i); }
    if (Math.random() < 0.5) { const a = Math.random() * TAU, d = Math.random() * S.r; w2.particles.emit('spark', x + Math.cos(a) * d, y + Math.sin(a) * d * 0.45 - 8, { n: 1, colors: ['#ffffff', S.c[0], S.c[1]] }); }
  }, ground(e, ctx) {
    const m = Math.min(1, e.t * 4, (S.time - e.t) * 3), pu = 1 + Math.sin(e.t * 5) * 0.04;
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.5);
    const g = ctx.createRadialGradient(0, 0, S.r * 0.1, 0, 0, S.r * pu); g.addColorStop(0, rgba(S.c[1], 0.8 * m)); g.addColorStop(0.7, rgba(S.c[0], 0.78 * m)); g.addColorStop(1, rgba(S.c[0], 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, S.r * pu, 0, TAU); ctx.fill();
    for (let b = 0; b < 5; b++) { const a = b * 1.26 + e.t * 0.7, d = S.r * 0.55, rr = S.r * (0.2 + 0.05 * Math.sin(e.t * 4 + b)); ctx.fillStyle = rgba(S.c[b % 2], 0.55 * m); ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, rr, 0, TAU); ctx.fill(); }
    ctx.restore();
  } });
}

/** Close-range moves: the pet runs up to the nearest foe, stays there for `hold` seconds, then goes back to its hero. Returns the run's time. */
function dashIn(w, pet, S, hold) {
  const t = foesNear(w, pet.x, pet.y, 1100)[0], T = 0.22; if (!t) return 0;
  const a = Math.atan2(t.y - pet.y, t.x - pet.x), d = Math.max(0, Math.hypot(t.x - pet.x, t.y - pet.y) - (t.r || 0) - 20), x1 = pet.x + Math.cos(a) * d, y1 = pet.y + Math.sin(a) * d;
  pet.rushing = true; pet.rushFrom = [pet.x, pet.y]; pet.rushTo = [x1, y1]; pet.rushT = 0; pet.rushLen = T; pet.facing = Math.cos(a) >= 0 ? 1 : -1;
  ribbon(w, S, pet.x, pet.y, x1, y1, 60, 0.4); sfx(w, 'dash', pet.x, { vol: 0.4, pitch: 1.3 });
  later(w, x1, y1, T + hold, () => { pet.rushing = false; pet.rushTo = null; });
  return T;
}
const KINDS = {
  rain(w, pet, S) {
    const fall = S.fall || 0.5, gap = Math.min(0.2, 1.5 / S.n);
    for (let i = 0; i < S.n; i++) later(w, pet.x, pet.y, i * gap, (w2) => {
      const [x, y] = spot(w2, pet, i);
      if (S.sprite) spritePop(w2, S.sprite, x, y, S.r * 1.5, fall, true); else meteor(w2, x, y, fall, col(S, i));
      later(w2, x, y, fall, (w3) => { zap(w3, pet, S, x, y, S.r, i); pillar(w3, x, y, S.r, col(S, i), 0.8); sfx(w3, 'portal', x, { vol: 0.3, pitch: 1.25 }); });
    });
  },
  bolt(w, pet, S) {
    for (let i = 0; i < S.n; i++) later(w, pet.x, pet.y, i * S.gap, (w2) => {
      const [x, y] = spot(w2, pet, i);
      if (S.sprite) spritePop(w2, S.sprite, x, y, S.r * 2.4, 0.75, false); else lightning(w2, x + 60, y - 760, x, y, col(S, i), col(S, i + 1), 0.3, 11);
      zap(w2, pet, S, x, y, S.r, i); pillar(w2, x, y, S.r, col(S, i), 0.7); sfx(w2, 'portal', x, { vol: 0.32, pitch: 1.5 });
    });
  },
  line(w, pet, S) {
    const L = foesNear(w, pet.x, pet.y, 1000);
    for (let l = 0; l < S.lines; l++) {
      const t = L[l % Math.max(1, L.length)], a = t ? Math.atan2(t.y - pet.y, t.x - pet.x) : (pet.facing > 0 ? 0 : Math.PI) + (l - 0.5) * 0.5;
      for (let i = 0; i < S.n; i++) later(w, pet.x, pet.y, i * 0.09, (w2) => {
        const x = pet.x + Math.cos(a) * S.step * (i + 1), y = pet.y + Math.sin(a) * S.step * (i + 1) * SQ;
        zap(w2, pet, S, x, y, S.r, i);
        bambooShoot(w2, x, y, S.r * 2.2);
        bloom(w2, x, y, S.r * 0.7, S.c[0], 5);
      });
    }
  },
  ring(w, pet, S) {
    const go = S.close ? dashIn(w, pet, S, S.rounds * 0.34 + 0.2) : 0;
    for (let k = 0; k < S.rounds; k++) later(w, pet.x, pet.y, go + k * 0.34, (w2) => {
      sfx(w2, 'dash', pet.x, { vol: 0.32, pitch: 1.5 });
      const near = foesNear(w2, pet.x, pet.y, 1200)[0], aim = near ? Math.atan2(near.y - pet.y, near.x - pet.x) : (pet.facing > 0 ? 0 : Math.PI);
      for (let i = 0; i < S.n; i++) {
        const a = S.fan ? aim + ((i / (S.n - 1)) - 0.5) * S.fan * 2 : k * (S.turn == null ? TAU / S.n / 2 : S.turn) + (i / S.n) * TAU;
        shot(w2, pet, S, i + k, pet.x, pet.y - 26, a, { speed: S.speed, life: S.life, R: S.R });
      }
    });
  },
  seek(w, pet, S) {
    const L = foesNear(w, pet.x, pet.y, 1100);
    for (let i = 0; i < S.n; i++) later(w, pet.x, pet.y, i * 0.13, (w2) => { sfx(w2, 'dash', pet.x, { vol: 0.3, pitch: 1.3 }); seeker(w2, pet, S, i, pet.x, pet.y - 30, L[i % Math.max(1, L.length)], { speed: S.speed, R: S.R }); });
  },
  spin(w, pet, S) {
    const gap = 0.32, T = S.hits * gap; let k = 0; const O = pet, go = dashIn(w, pet, S, T + 0.1);
    spawnEffect(w, { x: pet.x, y: pet.y, life: go + T + 0.1, topLayer: true,
      update(e, w2) { e.x = O.x; e.y = O.y; if (e.t >= go + k * gap && k < S.hits) { zap(w2, pet, S, O.x, O.y, S.r, k); sfx(w2, 'dash', O.x, { vol: 0.25, pitch: 1.1 + k * 0.05 }); k++; } },
      top(e, ctx) {
        const m = Math.min(1, e.t * 6, (go + T + 0.1 - e.t) * 5), n = Math.max(3, S.c.length), r = S.r * Math.min(1, 0.5 + e.t * 3);
        ctx.save(); ctx.translate(O.x, O.y - 26); ctx.scale(1, 0.62); ctx.lineCap = 'round';
        for (let i = 0; i < n; i++) { const a = e.t * 11 + (i / n) * TAU, c = col(S, i); ctx.strokeStyle = rgba(c, 0.6 * m); ctx.lineWidth = r * 0.16; ctx.beginPath(); ctx.arc(0, 0, r * 0.82, a, a + 1.2); ctx.stroke(); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(col(S, i + 1), 0.65 * m); ctx.lineWidth = r * 0.05; ctx.beginPath(); ctx.arc(0, 0, r * 0.82, a + 0.2, a + 1.2); ctx.stroke(); ctx.restore(); }
        ctx.restore();
        if (S.shot) for (let i = 0; i < 3; i++) { const a = e.t * 11 + (i / 3) * TAU; ctx.save(); ctx.globalAlpha *= m; drawShot(ctx, S.shot, O.x + Math.cos(a) * r * 0.82, O.y - 26 + Math.sin(a) * r * 0.5, a + Math.PI / 2, r * 0.2, col(S, i), col(S, i + 1), e.t); ctx.restore(); }
      } });
  },
  charge(w, pet, S) {
    const T = 0.3; pet.rushing = true; let x0 = pet.x, y0 = pet.y;
    for (let k = 0; k < S.legs; k++) later(w, pet.x, pet.y, k * (T + 0.08), (w2) => {
      const t = foesNear(w2, pet.x, pet.y, 1100)[k % Math.max(1, S.legs)] || foesNear(w2, pet.x, pet.y, 1100)[0], dir = pet.facing || 1;
      const a = t ? Math.atan2(t.y - pet.y, t.x - pet.x) : (dir > 0 ? 0 : Math.PI), dist = t ? Math.hypot(t.x - pet.x, t.y - pet.y) + 110 : 420;
      x0 = pet.x; y0 = pet.y; const x1 = x0 + Math.cos(a) * dist, y1 = y0 + Math.sin(a) * dist;
      pet.facing = Math.cos(a) >= 0 ? 1 : -1; pet.rushFrom = [x0, y0]; pet.rushTo = [x1, y1]; pet.rushT = 0; pet.rushLen = T;
      ribbon(w2, S, x0, y0, x1, y1, S.w); zapLine(w2, pet, S, x0, y0, x1, y1, S.w, k); sfx(w2, 'dash', x0, { vol: 0.5, pitch: 1.2 });
    });
    later(w, pet.x, pet.y, S.legs * (T + 0.08), () => { pet.rushing = false; pet.rushTo = null; });
  },
  beam(w, pet, S) {
    const L = foesNear(w, pet.x, pet.y, 1200), fire = (w2, i, a0) => {
      const x0 = pet.x, y0 = pet.y - 26, xe = x0 + Math.cos(a0) * S.len, ye = y0 + Math.sin(a0) * S.len * SQ;
      beamFire(w2, x0, y0, xe, ye, S.w, col(S, i)); zapLine(w2, pet, S, x0, y0, xe, ye, S.w, i); sfx(w2, 'portal', x0, { vol: 0.4, pitch: 1.3 });
    };
    const aims = []; for (let i = 0; i < S.n; i++) { const t = L[i % Math.max(1, L.length)]; aims.push(t ? Math.atan2(t.y - pet.y, t.x - pet.x) : (pet.facing > 0 ? 0 : Math.PI) + (i - (S.n - 1) / 2) * 0.35); }
    aims.forEach((a, i) => {
      const x0 = pet.x, y0 = pet.y - 26;
      beamCharge(w, x0, y0, x0 + Math.cos(a) * S.len, y0 + Math.sin(a) * S.len * SQ, S.w, 0.4, col(S, i));
      if (S.sweep) for (let k = 0; k < 5; k++) later(w, x0, y0, 0.4 + k * 0.12, (w2) => fire(w2, i, a - S.sweep / 2 + (k / 4) * S.sweep));
      else later(w, x0, y0, 0.4 + i * 0.14, (w2) => fire(w2, i, a));
    });
  },
  wave(w, pet, S) {
    for (let k = 0; k < S.n; k++) later(w, pet.x, pet.y, k * 0.42, (w2) => {
      const life = 0.8, x = pet.x, y = pet.y, sp = S.r / life, c = col(S, k), hit = new Set();
      glowWave(w2, x, y, sp, life, 60, c); glowWave(w2, x, y, sp * 0.86, life, 26, col(S, k + 1)); pillar(w2, x, y, 90, c, 0.6); sfx(w2, 'portal', x, { vol: 0.32, pitch: 1.1 });
      spawnEffect(w2, { x, y, life, update(e, w3) { for (const t of zap(w3, pet, S, x, y, sp * e.t, k, { exclude: hit })) hit.add(t); } });
    });
  },
  whirl(w, pet, S) {
    const [x, y] = spot(w, pet, 0, 0), gap = S.time / S.hits; let k = 0;
    vortex(w, x, y, S.r, S.time, S.c[0]); glowZone(w, x, y, S.r, 0.45, S.c[1]);
    const arms = (e, ctx, R, sq, lift, al) => {   // the storm: curved arms turning fast, solid colour under a thin light core
      const m = Math.min(1, e.t * 4, (S.time - e.t) * 3) * al; ctx.save(); ctx.translate(x, y - lift); ctx.scale(1, sq); ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) { const a0 = e.t * 7 + (i / 4) * TAU; ctx.beginPath(); for (let u = 0; u <= 1.001; u += 0.08) { const r = R * (0.16 + 0.84 * u), a = a0 + u * 2.6; if (u === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        ctx.strokeStyle = rgba(S.c[0], 0.62 * m); ctx.lineWidth = R * 0.17; ctx.stroke(); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(S.c[1], 0.75 * m); ctx.lineWidth = R * 0.05; ctx.stroke(); ctx.restore(); }
      ctx.restore();
    };
    spawnEffect(w, { x, y, life: S.time, topLayer: true, ground(e, ctx) { arms(e, ctx, S.r, 0.5, 0, 1); }, top(e, ctx) { arms(e, ctx, S.r * 0.7, 0.32, 70, 0.75); arms(e, ctx, S.r * 0.45, 0.25, 135, 0.55); }, update(e, w2, dt) {
      if (e.t >= k * gap + 0.3 && k < S.hits) { k++; zap(w2, pet, S, x, y, S.r, k); sfx(w2, 'ice', x, { vol: 0.2, pitch: 1.2 }); }
      for (const t of foesNear(w2, x, y, S.r + 40)) if (!t.isBoss && !t.boss) { t.x += (x - t.x) * dt * 0.9; t.y += (y - t.y) * dt * 0.9; }
    } });
  },
  pool(w, pet, S) { for (let i = 0; i < S.n; i++) later(w, pet.x, pet.y, i * 0.2, (w2) => { const [x, y] = spot(w2, pet, i, 30); pool(w2, pet, S, i, x, y); sfx(w2, 'ice', x, { vol: 0.3, pitch: 0.8 }); }); },
};

/** The icon + name over the pet while it casts. */
function castMark(w, pet, S) {
  const icon = S.icon || petSkillIcon(pet.petId), life = 1.6, name = getLang() === 'th' ? `${S.th}!` : `${S.en}!`;
  if (w.fx && w.fx.sticker) w.fx.sticker(pet.x, pet.y - pet.drawH() - 92, name, S.c[0]);
  if (!assets.has(icon)) return;
  const img = assets.img(icon), s = 74;
  spawnEffect(w, { x: pet.x, y: pet.y, life, topLayer: true, update(e) { e.x = pet.x; e.y = pet.y; }, top(e, ctx) {
    const k = Math.min(1, e.t * 7), al = Math.min(1, (life - e.t) * 4), z = s * (0.6 + 0.4 * k), X = pet.x - z / 2, Y = pet.y - pet.drawH() - 18 - z;
    ctx.save(); ctx.globalAlpha *= al;
    const g = ctx.createRadialGradient(pet.x, Y + z / 2, 0, pet.x, Y + z / 2, z); g.addColorStop(0, rgba(S.c[0], 0.6)); g.addColorStop(1, rgba(S.c[0], 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pet.x, Y + z / 2, z, 0, TAU); ctx.fill();
    roundRect(ctx, X, Y, z, z, 12); ctx.save(); ctx.clip(); ctx.drawImage(img, X, Y, z, z); ctx.restore(); roundRect(ctx, X, Y, z, z, 12); ctx.lineWidth = 3; ctx.strokeStyle = '#ffd23f'; ctx.stroke(); ctx.restore();
  } });
}
/** Casts the pet's skill now. */
export function castPetSkill(w, pet, S0 = null) {
  const S = S0 || PET_SKILLS[pet.petId]; if (!S) return false;   // S0: a relic skill (game/relic_skills.js) cast with the hero as the caster
  const fn = KINDS[S.kind]; if (!fn) return false;
  pet.happyT = Math.max(pet.happyT || 0, 1); pet.state = 'idle'; pet.idleT = 0;
  castMark(w, pet, S); fn(w, pet, S); bloom(w, pet.x, pet.y - 26, 60, S.c[0], 10);
  return true;
}
/** Called from the pet every frame: ready at the start of a fight, then every petSkillCd seconds. */
export function updatePetSkill(pet, dt, w) {
  if (!PET_SKILLS[pet.petId]) return;
  if (pet.rushing && pet.rushTo) {   // a charge carries the pet
    pet.rushT = Math.min(pet.rushLen, pet.rushT + dt); const u = pet.rushT / pet.rushLen;
    pet.x = pet.rushFrom[0] + (pet.rushTo[0] - pet.rushFrom[0]) * u; pet.y = pet.rushFrom[1] + (pet.rushTo[1] - pet.rushFrom[1]) * u;
  }
  if (pet.skillT == null) pet.skillT = 0;
  pet.skillT -= dt;
  if (pet.skillT > 0 || w.over || !on(pet.owner) || pet.owner.out) return;
  if (!foesNear(w, pet.x, pet.y, 800).length) return;
  if (castPetSkill(w, pet)) pet.skillT = rule('petSkillCd', 30);
}

// ------------------------------------------------------------------ RELIC SKILLS (user 2026-11-07, data/relic_skills.js)
// The hero wearing a Hunt Book miniboss relic casts its boss move by itself: ready at the fight start, then every relicSkillCd s, when a foe
// is within 800 px. The caster is a stand-in that follows the hero (a charge carries the stand-in, not the hero); the damage is the hero's.
export function updateRelicSkill(hero, S, dt, w) {
  const C = hero._relicCaster || (hero._relicCaster = { petId: 'relic', owner: hero, x: hero.x, y: hero.y, drawH: () => (hero.height || 100) * (hero.scaleK || 1) });
  if (C.rushing && C.rushTo) { C.rushT = Math.min(C.rushLen, C.rushT + dt); const u = C.rushT / C.rushLen; C.x = C.rushFrom[0] + (C.rushTo[0] - C.rushFrom[0]) * u; C.y = C.rushFrom[1] + (C.rushTo[1] - C.rushFrom[1]) * u; if (C.rushT >= C.rushLen) C.rushing = false; }
  else { C.x = hero.x; C.y = hero.y; }
  if (C.skillT == null) C.skillT = 0;
  C.skillT -= dt;
  if (C.skillT > 0 || w.over || !on(hero) || hero.out) return;
  if (!foesNear(w, hero.x, hero.y, 800).length) return;
  if (castPetSkill(w, C, S)) {
    C.skillT = rule('relicSkillCd', 30);
    if (S.guard) { hero._relicGuard = S.guard; hero._relicGuardUntil = (w.time || 0) + (S.guardT || 5); }
  }
}
