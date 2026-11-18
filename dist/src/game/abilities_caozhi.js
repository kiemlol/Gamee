// CAO ZHI (C063, class mage, code AD; MyTeam Warlords 2026-10-26). Art = c063_caozhi #1 (assets/src/c063_caozhi/install_czh_hero.py).
// User kit: "สกิล เมื่อกดจะโจมตี 3 ดอก ศัตรูที่โดนจะลดแต้มลง 10 หน่วย แต้มที่ใช้ในอัลติ / อัลติ เมื่อกดใช้ จะใบ้ศัตรูทุกคน 6 วิ แต่ละวิจะลดเลือดตามค่า INT ของผู้ร่าย".
// Redone 2026-10-26 (user: "ขออลังการกว่านี้ เรืองแสงสวยงาม อัลติไม่เอาภาษาจีน ให้ปล่อยยันหลากสีขึ้นฟ้าแล้วใบ้"): no Chinese text anywhere.
//   basic         magefire_basic (a bolt from his staff), his own basic stats
//   caozhi_skill  Seven-Step Verses  a 7-point magic circle under him, then three glowing PHOENIXES swoop one after another (each on its own
//                                    arc) at the foe nearest the aim (<= range; a new target when it dies): each = dmg x intBoost + a
//                                    starburst and DRAINS `drain` (10) ULT points (enemy heroes: p.energy; monsters have none)
//   caozhi_ult    Ode of Silence     36 glowing TALISMANS in many colours (paper slips with a rune, no writing) spiral up a column of light
//                                    into the sky, then swoop down and stick on EVERY foe: each is SILENCED (ใบ้) `dur` (6) s and every 1 s
//                                    loses INT x `perInt` HP (the caster's INT, abilities_guojia.js intOf; a real number)
// Looks (stats.skill.style / stats.ult.style, 3 each): a Phoenix Gold / rainbow talismans   b Jade / green-blue talismans   c Twilight / violet-pink talismans
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx, handPos } from './abilities_fx.js';
import { intBoost, intOf } from './abilities_guojia.js';
import { silence } from './abilities_zhangliang.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#ffb43a', c2: '#fff4c8', d: '#5a1a0a', tal: ['#ff4a4a', '#ff9a2a', '#ffe23a', '#4aff7a', '#3ac8ff', '#7a6aff', '#ff6ae0'] },
  b: { c: '#3ad89a', c2: '#e8fff4', d: '#0a3a2a', tal: ['#3ad89a', '#7affc8', '#3ac8ff', '#e8fff4', '#ffe23a'] },
  c: { c: '#a06aff', c2: '#ffe8a8', d: '#2a0a4a', tal: ['#a06aff', '#ff6ae0', '#3ac8ff', '#ffe8a8', '#ffffff'] },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function foesOf(world, p) { return targetsFor(world, p.team || 'player').filter(live); }
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
function areaFoesOf(world, p) { return targetsFor(world, p.team || 'player').filter(liveA); }
const muzzle = (p, a) => { try { const m = handPos(p, a); return { x: m.x, y: m.y - (m.z || 0) }; } catch (e) { return { x: p.x + Math.cos(a) * 30, y: p.y - 60 }; } };

/** A glowing phoenix flying along angle a (wing beat phase t), size s, alpha k: body, two swept wings, crest, long flame tail. */
function phoenix(ctx, x, y, a, s, t, L, k) {
  const flap = Math.sin(t * 22) * 0.5;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 24; ctx.globalAlpha = k; ctx.lineCap = 'round';
  glow(ctx, 0, 0, s * 2.2, L.c, 0.55); glow(ctx, 0, 0, s * 0.9, L.c2, 0.9);
  for (let i = 0; i < 5; i++) { const q = i / 4; ctx.strokeStyle = rgba(i % 2 ? L.c : L.c2, 0.75 * (1 - q * 0.6)); ctx.lineWidth = s * (0.5 - q * 0.08); ctx.beginPath(); ctx.moveTo(-s * 0.3, 0); ctx.quadraticCurveTo(-s * (1.6 + q), (q - 0.5) * s * 1.6 + Math.sin(t * 12 + i) * s * 0.3, -s * (3.2 + q * 0.8), (q - 0.5) * s * 2.6); ctx.stroke(); }   // flame tail
  for (const sd of [-1, 1]) {   // wings
    ctx.fillStyle = rgba(sd < 0 ? L.c : L.c2, 0.85);
    ctx.beginPath(); ctx.moveTo(s * 0.2, 0); ctx.quadraticCurveTo(-s * 0.2, sd * s * (1.6 + flap), -s * 1.3, sd * s * (1.9 + flap)); ctx.quadraticCurveTo(-s * 0.5, sd * s * 0.7, -s * 0.4, 0); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = rgba(WHITE, 1); ctx.beginPath(); ctx.ellipse(0, 0, s * 0.7, s * 0.32, 0, 0, TAU); ctx.fill();   // body
  ctx.beginPath(); ctx.moveTo(s * 0.95, 0); ctx.lineTo(s * 0.55, -s * 0.12); ctx.lineTo(s * 0.55, s * 0.12); ctx.closePath(); ctx.fill();   // beak
  ctx.strokeStyle = rgba(L.c2, 1); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s * 0.4, -s * 0.2); ctx.quadraticCurveTo(s * 0.1, -s * 0.9, -s * 0.3, -s * 0.8); ctx.stroke();   // crest
  ctx.restore();
}
/** A talisman slip (NO writing): a glowing coloured paper with a gold border and a rune of a circle + lines, rotated rot. */
function talisman(ctx, x, y, w, h, rot, c, k) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = k;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, h * 1.1, c, 0.6); ctx.restore();
  ctx.fillStyle = c; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = 2; ctx.strokeRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4);
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, -h * 0.18, w * 0.26, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -h * 0.02); ctx.lineTo(0, h * 0.38); ctx.moveTo(-w * 0.25, h * 0.14); ctx.lineTo(w * 0.25, h * 0.14); ctx.moveTo(-w * 0.18, h * 0.28); ctx.lineTo(w * 0.18, h * 0.28); ctx.stroke();
  ctx.restore();
}

// ================================================================================================== skill: Seven-Step Verses (3 glowing phoenixes)
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  const pick = () => { let best = null, bd = Infinity; for (const f of foesOf(world, p)) { if (Math.hypot(f.x - p.x, f.y - p.y) > b.range) continue; const d = Math.hypot(f.x - aim.x, f.y - aim.y); if (d < bd) { bd = d; best = f; } } return best; };
  let tgt = pick();
  const run = { shots: 0, hits: 0, drained: 0 };
  if (!tgt) { floatLabel(world, p, 'NO TARGET', '#aaaaaa'); return run; }
  p.facing = tgt.x >= p.x ? 1 : -1; p.poseF = 3; p.poseT = 0.6; p.casting = Math.max(p.casting || 0, 0.35);
  floatLabel(world, p, 'SEVEN-STEP VERSES', L.c2); shout(p, 'verse', 0.8, 1.4);
  world.fx.ring(p.x, p.y, 10, 120, L.c, 0.4, 6);
  const X = p.x, Y = p.y;
  spawnEffect(world, { x: X, y: Y, life: b.n * b.gap + 0.7, ground(e, ctx, w) {   // a glowing 7-point magic circle under him
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 6) * Math.max(0, Math.min(1, (e.life - e.t) / 0.4));
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 18;
    ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 95, 0, TAU); ctx.stroke();
    ctx.rotate(T * 1.5); ctx.strokeStyle = rgba(L.c, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath();
    for (let i = 0; i <= 7; i++) { const a = i * TAU * 3 / 7; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 80, Math.sin(a) * 80); } ctx.stroke();
    for (let i = 0; i < 7; i++) { const a = i * TAU / 7; glow(ctx, Math.cos(a) * 95, Math.sin(a) * 95, 14, L.c2, 0.8 * k); }
    ctx.restore();
  } });
  for (let i = 0; i < b.n; i++) {
    spawnEffect(world, { x: p.x, y: p.y, life: i * b.gap + 0.01, end(e, w) {
      if (gone(p)) return;
      if (!live(tgt)) tgt = pick();
      if (!tgt) return;
      const t = tgt, a = Math.atan2(hy(t) - (p.y - 60), t.x - p.x), m = muzzle(p, a), fly = Math.max(0.16, Math.hypot(t.x - m.x, hy(t) - m.y) / b.speed), arc = (i - 1) * 70;
      run.shots++; sfx(w, 'holy', p.x, { pitch: 1.2 + i * 0.15, vol: 0.45 }); w.particles.burst('spark', m.x, m.y, 10, { colors: [WHITE, L.c2, L.c], speed: 1.4 });
      const tr = [];
      spawnEffect(w, { x: m.x, y: m.y, life: fly + 0.5, topLayer: true, data: { x: m.x, y: m.y, a, hit: false }, update(e2, w2) {
        const d = e2.data; if (d.hit) return;
        const u = Math.min(1, e2.t / fly), tx = live(t) ? t.x : d.x, ty = live(t) ? hy(t) : d.y;
        const nx = m.x + (tx - m.x) * u, ny = m.y + (ty - m.y) * u - Math.sin(u * Math.PI) * (40 + arc);   // each phoenix swoops on its own arc
        if (nx !== d.x || ny !== d.y) d.a = Math.atan2(ny - d.y, nx - d.x);
        d.x = nx; d.y = ny; tr.push([nx, ny]); if (tr.length > 14) tr.shift();
        if (u < 1) return;
        d.hit = true;
        if (!live(t)) return;
        const dd = dealDamage(w2, t, b.dmg * intBoost(p), { source: p, kind: 'magic', dmgType: 'magic', isSkill: true, crit: false, color: L.c2, flash: 0.12 });
        if (dd > 0) run.hits++;
        if (typeof t.energy === 'number' && t.energy > 0) { const k = Math.min(t.energy, b.drain); t.energy -= k; run.drained += k; floatLabel(w2, t, `ULT -${Math.round(k)}`, L.c); }
        impactFx(w2, t.x, hy(t), L.c, 1.3); w2.fx.ring(t.x, t.y, 8, 90, L.c2, 0.35, 6); w2.particles.burst('spark', t.x, hy(t), 22, { colors: [WHITE, L.c2, L.c], speed: 2 });
        sfx(w2, 'fire', t.x, { pitch: 1.4, vol: 0.35 });
      }, top(e2, ctx) {
        const d = e2.data, fade = d.hit ? Math.max(0, 1 - (e2.t - fly) / 0.4) : 1;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let j = 0; j < tr.length; j++) { const q = (j + 1) / tr.length; glow(ctx, tr[j][0], tr[j][1], 26 * q, j % 2 ? L.c : L.c2, 0.4 * q * fade); }   // feather-fire trail
        if (d.hit) { const u = Math.min(1, (e2.t - fly) / 0.5); ctx.strokeStyle = rgba(L.c2, 0.9 * (1 - u)); ctx.lineWidth = 6 * (1 - u) + 1; ctx.beginPath(); ctx.arc(d.x, d.y, 20 + 90 * u, 0, TAU); ctx.stroke(); for (let r = 0; r < 8; r++) { const q = r * TAU / 8; ctx.beginPath(); ctx.moveTo(d.x + Math.cos(q) * 20, d.y + Math.sin(q) * 20); ctx.lineTo(d.x + Math.cos(q) * (40 + 90 * u), d.y + Math.sin(q) * (40 + 90 * u)); ctx.stroke(); } }   // starburst
        ctx.restore();
        if (!d.hit) phoenix(ctx, d.x, d.y, d.a, 30, e2.t, L, 1);
      } });
    } });
  }
  return run;
}

// ================================================================================================== ult: Ode of Silence (talismans to the sky)
function ult(world, p) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a, perTick = Math.max(1, intOf(p) * b.perInt), cols = L.tal;
  p.poseF = 2; p.poseT = 0.8; p.casting = Math.max(p.casting || 0, 0.45);
  floatLabel(world, p, 'ODE OF SILENCE', L.c2); shout(p, 'ode', 1, 2.2, true);
  world.fx.flashScreen && world.fx.flashScreen(L.c2, 0.25, 0.35);
  sfx(world, 'holy', p.x, { pitch: 0.5, vol: 0.7 }); sfx(world, 'blessing', p.x, { pitch: 0.8, vol: 0.5 });
  const list = areaFoesOf(world, p);   // MAP-WIDE (AREA): vanish-hidden heroes are sealed too
  const run = { silenced: list.length, ticks: 0, hits: 0, perTick };
  const RISE = 0.7, FALL = 0.45, LAND = RISE + FALL;   // the talismans fly up, then swoop down and stick on every foe
  const X = p.x, Y = p.y - 70;
  const slips = [];
  for (let i = 0; i < 36; i++) slips.push({ c: cols[i % cols.length], a: i * 2.4, r: 40 + (i % 6) * 26, sp: 2 + (i % 4) * 0.6, d: (i % 12) * 0.03, tgt: list.length ? list[i % list.length] : null, off: list.length ? (Math.floor(i / list.length) % 3) - 1 : 0 });
  spawnEffect(world, { x: X, y: Y, life: LAND + b.dur + 0.8, topLayer: true, data: { tick: b.tick, sealed: false }, update(e, w, dt) {
    const d = e.data;
    if (!d.sealed && e.t >= LAND) {   // they land: every foe is SILENCED
      d.sealed = true;
      for (const f of list) { if (!liveA(f)) continue; silence(w, f, b.dur); w.particles.burst('spark', f.x, f.y - (f.height || 80) * 0.6, 14, { colors: cols, speed: 1.6 }); }
      w.shake && w.shake(5, 0.25); sfx(w, 'curse', X, { pitch: 1.3, vol: 0.5 });
    }
    if (!d.sealed || run.ticks >= Math.round(b.dur / b.tick)) return;
    d.tick -= dt; if (d.tick > 1e-6) return;
    d.tick += b.tick; run.ticks++;
    for (const f of list) {
      if (!liveA(f)) continue;
      const dd = dealDamage(w, f, perTick, { source: p, kind: 'magic', dmgType: 'magic', isUlt: true, crit: false, effectTick: true, color: L.c2, flash: 0.06, aoe: true });
      if (dd > 0) run.hits++;
    }
    sfx(w, 'holy', X, { pitch: 1.6, vol: 0.2 });
  }, top(e, ctx, w) {
    const T = (w && w.time) || e.t, end = Math.max(0, Math.min(1, (e.life - e.t) / 0.6));
    const V = w.camera.viewRect(0), skyY = V.y + V.h * 0.1;
    if (e.t < RISE + 0.3) {   // the column of light they rise through
      const k = Math.max(0, 1 - e.t / (RISE + 0.3));
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createLinearGradient(X, skyY, X, Y + 70); g.addColorStop(0, rgba(L.c2, 0)); g.addColorStop(1, rgba(L.c2, 0.55 * k)); ctx.fillStyle = g; ctx.fillRect(X - 55, skyY, 110, Y + 70 - skyY);
      glow(ctx, X, Y + 60, 120, L.c, 0.5 * k); ctx.restore();
    }
    for (const s of slips) {
      const t0 = e.t - s.d; if (t0 <= 0) continue;
      let x, y, rot;
      if (t0 < RISE) {   // spiralling up into the sky
        const u = t0 / RISE, r = s.r * (0.3 + u);
        x = X + Math.cos(s.a + t0 * s.sp * 4) * r; y = Y + (skyY - Y) * u + Math.sin(s.a + t0 * s.sp * 4) * r * 0.25; rot = Math.sin(t0 * 10 + s.a) * 0.6;
      } else if (t0 < LAND && s.tgt) {   // swooping down onto its foe
        const u = (t0 - RISE) / FALL, sx = X + Math.cos(s.a) * s.r * 1.3, f = s.tgt, h = (f.height || 80) * (f.scaleK || 1), tx = f.x + s.off * 16, ty = f.y - h * 0.62;
        x = sx + (tx - sx) * u; y = skyY + (ty - skyY) * u * u; rot = (1 - u) * Math.sin(s.a) * 1.2;
      } else if (s.tgt && live(s.tgt)) {   // stuck on the foe, fluttering
        const f = s.tgt, h = (f.height || 80) * (f.scaleK || 1); x = f.x + s.off * 16; y = f.y - h * 0.62; rot = s.off * 0.25 + Math.sin(T * 6 + s.a) * 0.08;
      } else continue;
      talisman(ctx, x, y, 18, 40, rot, s.c, end);
    }
    if (e.t > LAND) for (const f of list) {   // a soft rainbow halo spinning round every sealed foe
      if (!live(f)) continue; const h = (f.height || 80) * (f.scaleK || 1);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 3; ctx.shadowBlur = 12;
      for (let i = 0; i < 3; i++) { const c = cols[(i + Math.floor(T * 4)) % cols.length]; ctx.strokeStyle = rgba(c, 0.7 * end); ctx.shadowColor = c; ctx.beginPath(); ctx.ellipse(f.x, f.y - h * 0.5, h * 0.45, h * 0.14, T * (i + 1) * 0.6, 0, TAU); ctx.stroke(); }
      ctx.restore();
    }
  }, lights(e, Lt) { Lt.add(X, Y, 260, { color: L.c, intensity: 0.6, glow: 0.4 }); } });
  return run;
}

export const ABILITIES_CAOZHI = {
  caozhi_skill: { cast: skill },
  caozhi_ult: { cast: ult },
};
