// YUE JIN (C067, class bomber, code BM; MyTeam Warlords 2026-10-26). Art = c033_yuanshao #6 (assets/src/c067_yuejin/install_yj_hero.py).
// User kit: "สกิลวาง กับดัก ระเบิดดิน โดนแล้วติด stun100% อัลติ โยนระเบิดสายรุ้งใส่ศัตรู ติดสถานะใบ้ 3 วิ ทำเรืองแสงสวยๆนะ".
//   basic         bomber_basic (Bomb Toss), his own basic stats
//   yuejin_skill  Earth Mine     a TRAP: he buries an earth bomb `place` px in front of him (toward the aim), armed after `arm` s, foes
//                                cannot see it. The first foe within `trig` sets it off: a column of rock and light bursts up - dmg to every
//                                foe within r and a guaranteed STUN `stun` s (100%: ccResist ignored, bosses too). Up to `max` traps
//                                (planting one more removes the oldest, unexploded); a trap lasts `life` s
//   yuejin_ult    Rainbow Bomb   one big glowing rainbow bomb lobbed at the aim (<= reach): dmg to every foe within r and SILENCE
//                                `silence` s (enemy._silenceUntil: no special moves; enemy heroes in Bot Battle / PvP: no skill / ult)
// Looks (stats.skill.style / stats.ult.style, 3 each)
//   skill  a  Amber Earth   gold-amber light, brown rocks     b  Jade Quake   jade-green light, grey rocks     c  Magma   red-orange lava light
//   ult    a  Rainbow Burst a rainbow flash with rays         b  Rainbow Rings  expanding rainbow rings        c  Prism Stars  rainbow stars
import { spawnEffect } from './entity.js';
import { dealDamage, areaFoe, targetsFor } from './combat.js';
import { glow, rgba, starPath } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { lob, foesNear, drawBomb } from './abilities_bomber_job.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const RAINBOW = ['#ff4a4a', '#ff9a2a', '#ffe03a', '#3ae07a', '#3ab8ff', '#6a6aff', '#c06aff'];
const EARTH = { a: { c: '#ffb43a', c2: '#fff08a', rock: '#7a5a3a' }, b: { c: '#2ad88a', c2: '#c8ffe0', rock: '#6a7068' }, c: { c: '#ff4a1a', c2: '#ffc23a', rock: '#4a2a20' } };
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const foesNearA = (w, p, x, y, r) => targetsFor(w, p.team || 'player').filter((o) => liveA(o) && Math.hypot(o.x - x, (o.y - y) * 1.25) <= r);
const hy = (t) => t.y - (t.height || 80) * 0.5;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
/** Dizzy stars spinning over a stunned foe for `dur` s. */
function starsFx(world, f, dur) {
  spawnEffect(world, { x: f.x, y: f.y, life: dur, topLayer: true, top(e, ctx, w) {
    if (!live(f)) return;
    const top = f.y - (f.height || 80) * (f.scaleK || 1) - 12, T = (w && w.time) || e.t;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) { const a = T * 5 + i * TAU / 3, x = f.x + Math.cos(a) * 20, y = top + Math.sin(a) * 6; glow(ctx, x, y, 10, '#ffd84a', 0.8); ctx.fillStyle = WHITE; starPath(ctx, x, y, 6, 0.45, 5, a); ctx.fill(); }
    ctx.restore();
  } });
}

// ================================================================================================== skill: Earth Mine
function skill(world, p, aim) {
  const b = S(p).skill, L = EARTH[b.style] || EARTH.a;
  const a = aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : ((p.facing || 1) > 0 ? 0 : Math.PI);
  let ax = p.x + Math.cos(a) * b.place, ay = p.y + Math.sin(a) * b.place * 0.7;
  if (world.clampPoint) { const c = world.clampPoint(ax, ay); if (c) { ax = c.x; ay = c.y; } }
  if (Math.abs(Math.cos(a)) > 0.15) p.facing = Math.cos(a) > 0 ? 1 : -1;
  p.poseF = 0; p.poseT = 0.3; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'EARTH MINE', L.c2); shout(p, 'mine', 0.6, 1.4);
  const traps = p._yjTraps || (p._yjTraps = []);
  while (traps.filter((m) => !m.gone).length >= b.max) { const old = traps.find((m) => !m.gone); old.gone = true; world.particles.burst('dust', old.run.x, old.run.y, 5, { r: 12 }); }
  const run = { armed: false, fired: false, hits: 0, stunned: new Set(), x: ax, y: ay };
  const trap = { gone: false, run }; traps.push(trap);
  world.particles.burst('dust', ax, ay, 8, { r: 16 }); sfx(world, 'slash', ax, { vol: 0.25, pitch: 0.6 });
  spawnEffect(world, { x: ax, y: ay, life: b.life + b.arm + 0.9, data: run, update(e, w) {
    if (trap.gone && !run.fired) { e.t = e.life; return; }
    if (!run.armed) { if (e.t >= b.arm) run.armed = true; else return; }
    if (run.fired) return;
    if (e.t > b.life + b.arm) { trap.gone = true; w.particles.burst('dust', ax, ay, 5, { r: 12 }); e.t = e.life; return; }
    if (!foesNear(w, p, ax, ay, b.trig).length) return;
    run.fired = true; trap.gone = true;
    for (const f of foesNearA(w, p, ax, ay, b.r)) {
      dealDamage(w, f, b.dmg, { source: p, kind: 'phys', isSkill: true, color: L.c, flash: 0.08, knockback: 0, aoe: true });
      if (liveA(f) && f.status) { f.status.stun = Math.max(f.status.stun || 0, b.stun); if (typeof f.interrupt === 'function' && f.kind !== 'player') f.interrupt(w); run.stunned.add(f); starsFx(w, f, b.stun); }   // STUN 100%: no resist
      run.hits++; impactFx(w, f.x, hy(f), L.c, 1.1);
    }
    w.particles.burst('dust', ax, ay - 10, 16, { r: 40 }); w.particles.burst('spark', ax, ay - 40, 18, { colors: [WHITE, L.c2, L.c], speed: 2 });
    w.fx.ring(ax, ay, 10, b.r, L.c, 0.35, 8); w.fx.light(ax, ay - 40, 300, L.c, 0.6, 0.5); w.shake(7, 0.25); w.hitstop(0.04);
    sfx(w, 'explosion', ax, { pitch: 0.8, vol: 0.6 }); sfx(w, 'hit_heavy', ax, { pitch: 0.7, vol: 0.5 });
    e.t = Math.max(e.t, e.life - 0.8); run.boomT = e.t;   // the burst plays out over the last 0.8 s
  }, ground(e, ctx, w) {
    const T = (w && w.time) || e.t;
    if (run.fired) {   // the burst: cracked glowing ground
      const u = Math.min(1, (e.t - run.boomT) / 0.8), A = 1 - u;
      ctx.save(); ctx.translate(ax, ay); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, b.r); g.addColorStop(0, rgba(L.c2, 0.6 * A)); g.addColorStop(1, rgba(L.c, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(L.c2, 0.9 * A); ctx.lineWidth = 4;
      for (let i = 0; i < 8; i++) { const q = i * TAU / 8 + 0.3, l = b.r * (0.6 + 0.3 * ((i * 5) % 3) / 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(q + 0.15) * l * 0.5, Math.sin(q + 0.15) * l * 0.5); ctx.lineTo(Math.cos(q) * l, Math.sin(q) * l); ctx.stroke(); }
      ctx.restore(); return;
    }
    if (trap.gone) return;
    // the buried trap: a dirt mound with a glowing rune and a blinking fuse (faint until armed)
    const k = run.armed ? 1 : 0.45 + 0.4 * Math.min(1, e.t / b.arm), bl = 0.35 + 0.45 * Math.max(0, Math.sin(T * (run.armed ? 5 : 12)));
    ctx.save();
    ctx.fillStyle = rgba(L.rock, 0.6 * k); ctx.beginPath(); ctx.ellipse(ax, ay, 22, 9, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba('#1a1414', 0.9 * k); ctx.beginPath(); ctx.ellipse(ax, ay - 3, 12, 8, 0, Math.PI, 0); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c, 0.6 * k * bl); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(ax, ay, 19, 7.5, 0, 0, TAU); ctx.stroke();
    glow(ctx, ax + 5, ay - 10, 9, L.c2, bl * k); glow(ctx, ax, ay - 2, 26, L.c, 0.2 * k);
    ctx.restore();
  }, top(e, ctx) {   // the burst: a pillar of light and flying rocks
    if (!run.fired) return;
    const u = Math.min(1, (e.t - run.boomT) / 0.8), A = 1 - u;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
    const H = 220 * Math.min(1, u * 4), g = ctx.createLinearGradient(ax, ay, ax, ay - H);
    g.addColorStop(0, rgba(L.c2, 0.9 * A)); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(ax, ay - H * 0.5, 34 * (1 - u * 0.5), H * 0.5, 0, 0, TAU); ctx.fill();
    glow(ctx, ax, ay - 30, 80, L.c, 0.7 * A);
    ctx.restore();
    ctx.fillStyle = rgba(L.rock, A);
    for (let i = 0; i < 9; i++) { const q = i * TAU / 9 + 0.4, d = 30 + 110 * u, x = ax + Math.cos(q) * d, y = ay - 20 - Math.sin(u * Math.PI) * (60 + (i % 3) * 30) + Math.sin(q) * d * 0.4; ctx.beginPath(); ctx.arc(x, y, 5 + (i % 3) * 2, 0, TAU); ctx.fill(); }
  } });
  return run;
}

// ================================================================================================== ult: Rainbow Bomb
function rainbowBomb(ctx, x, y, r, t) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < RAINBOW.length; i++) { const a = t * 8 + i * TAU / RAINBOW.length; glow(ctx, x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9, r * 1.3, RAINBOW[i], 0.55); }
  ctx.restore();
  drawBomb(ctx, x, y, r, t);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 0.8, WHITE, 0.5); ctx.restore();
}
const BURST = {
  a(ctx, x, y, R, u, A) {   // Rainbow Burst: rays + a white flash
    glow(ctx, x, y, R * (0.6 + u), WHITE, 0.6 * A);
    for (let i = 0; i < 14; i++) { const q = i * TAU / 14 + u, c = RAINBOW[i % RAINBOW.length]; ctx.strokeStyle = rgba(c, 0.9 * A); ctx.lineWidth = 6 * A + 1; ctx.beginPath(); ctx.moveTo(x + Math.cos(q) * R * 0.2, y + Math.sin(q) * R * 0.12); ctx.lineTo(x + Math.cos(q) * R * (0.5 + 0.6 * u), y + Math.sin(q) * R * (0.3 + 0.36 * u)); ctx.stroke(); }
  },
  b(ctx, x, y, R, u, A) {   // Rainbow Rings: one ring per colour, expanding one after another
    for (let i = 0; i < RAINBOW.length; i++) { const v = Math.max(0, Math.min(1, u * 1.6 - i * 0.08)); if (v <= 0) continue; ctx.strokeStyle = rgba(RAINBOW[i], 0.9 * A * (1 - v * 0.4)); ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(x, y, R * v, R * v * SQ, 0, 0, TAU); ctx.stroke(); }
    glow(ctx, x, y - 20, R * 0.7, WHITE, 0.4 * A);
  },
  c(ctx, x, y, R, u, A) {   // Prism Stars: rainbow stars flying out
    glow(ctx, x, y - 20, R * 0.8, '#ffe03a', 0.4 * A);
    for (let i = 0; i < 12; i++) { const q = i * TAU / 12, d = R * u * (0.6 + 0.4 * (i % 2)), sx = x + Math.cos(q) * d, sy = y - 20 + Math.sin(q) * d * 0.6 - Math.sin(u * Math.PI) * 30, c = RAINBOW[i % RAINBOW.length]; glow(ctx, sx, sy, 16, c, 0.8 * A); ctx.fillStyle = rgba(WHITE, A); starPath(ctx, sx, sy, 9, 0.45, 5, u * 6 + i); ctx.fill(); }
  },
};
function ult(world, p, aim) {
  const b = S(p).ult, look = BURST[b.style] ? b.style : 'a';
  let ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * b.reach * 0.7, ay = aim && aim.y != null ? aim.y : p.y;
  { const d = Math.hypot(ax - p.x, ay - p.y); if (d > b.reach) { ax = p.x + (ax - p.x) * b.reach / d; ay = p.y + (ay - p.y) * b.reach / d; } }
  if (Math.abs(ax - p.x) > 4) p.facing = ax > p.x ? 1 : -1;
  p.casting = Math.max(p.casting || 0, 0.4); p.poseF = 3; p.poseT = 0.45;
  floatLabel(world, p, 'RAINBOW BOMB', '#ffe03a'); shout(p, 'rainbow', 1, 1.6, true);
  const run = { landed: false, hits: 0, silenced: new Set() };
  lob(world, p, ax, ay, b.flight, (w) => {
    run.landed = true;
    for (const f of foesNearA(w, p, ax, ay, b.r)) {
      dealDamage(w, f, b.dmg, { source: p, kind: 'phys', isUlt: true, color: '#ffe03a', flash: 0.1, aoe: true });
      if (liveA(f)) { f._silenceUntil = Math.max(f._silenceUntil || 0, w.time + b.silence); run.silenced.add(f); floatLabel(w, f, 'SILENCE', '#e0c8ff'); }
      run.hits++;
    }
    w.particles.burst('spark', ax, ay - 30, 30, { colors: RAINBOW, speed: 2.2 });
    w.fx.flashScreen('#ffffff', 0.15, 0.15); w.fx.light(ax, ay - 40, 380, '#ffe03a', 0.7, 0.6); w.shake(8, 0.3);
    sfx(w, 'explosion', ax, { pitch: 1.3, vol: 0.6 }); sfx(w, 'holy', ax, { pitch: 1.6, vol: 0.4 });
    spawnEffect(w, { x: ax, y: ay, life: 0.9, topLayer: true, top(e, ctx) { const u = e.t / 0.9, A = 1 - u; ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, '#ffe03a'); BURST[look](ctx, ax, ay, b.r, u, A); ctx.restore(); } });
    for (const f of run.silenced) spawnEffect(w, { x: f.x, y: f.y, life: b.silence, topLayer: true, top(e, ctx, w2) {   // a rainbow seal over the mouth
      if (!live(f)) return;
      const T = (w2 && w2.time) || e.t, x = f.x + (f.facing || 1) * 6, y = f.y - (f.height || 80) * (f.scaleK || 1) * 0.62, k = Math.min(1, e.t * 6, (e.life - e.t) * 3);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) { ctx.strokeStyle = rgba(RAINBOW[(i + Math.floor(T * 6)) % RAINBOW.length], 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 12, y - 6 + i * 4); ctx.lineTo(x + 12, y - 6 + i * 4); ctx.stroke(); }
      glow(ctx, x, y, 18, WHITE, 0.4 * k);
      ctx.restore();
    } });
  }, 16, rainbowBomb);
  return run;
}

export const ABILITIES_YUEJIN = {
  yuejin_skill: { cast: skill },
  yuejin_ult: { cast: ult },
};
