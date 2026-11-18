// CAI MAO (C120, class bomber, code BM; MyTeam Warlords 2026-10-26). Art = c026_lumeng #7 (assets/src/c120_caimao/install_cm_hero.py).
// User kit: "สกิล วางระเบิดไฟฟ้า เดินมาโดนหมู่จะติดสถานะชา เลเวล3 อัลติหมู่ โยนระเบิดสายฟ้าไปที่เป้าหมาย เมื่อระเบิดออกแล้วฟ้าจะผ่าเพิ่มอีก 2 ที".
//   basic         bomber_basic (Bomb Toss), his own basic stats
//   caimao_skill  Thunder Mine      he sets an electric mine at the aim point (<= reach), hidden from foes. The first foe that steps within
//                                   `trig` sets it off: a lightning blast (r) - dmg to every foe inside and PARALYSIS raised to level `paraLv` (3).
//                                   Up to `max` mines at once (the oldest goes off by itself), a mine lasts `life` s
//   caimao_ult    Thunderstorm Bomb (ultTarget) one big lightning bomb lobbed at the aim (<= reach): blast r = dmg to every foe inside, then
//                                   `bolts` (2) more lightning bolts crash onto the same spot `boltGap` s apart, each boltDmg to every foe inside
// Looks (stats.skill.style / stats.ult.style, 3 each)
//   a  Golden Thunder  yellow-white lightning
//   b  Violet Storm    violet lightning with white cores
//   c  Azure Spark     blue-cyan electric arcs
import { spawnEffect } from './entity.js';
import { dealDamage } from './combat.js';
import { addEffect, effectLvl } from './effects.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { lob, foesNear, foesNearA, drawBomb } from './abilities_bomber_job.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#ffd22a', c2: '#fff6b0' },
  b: { c: '#a05aff', c2: '#e8d8ff' },
  c: { c: '#3ab8ff', c2: '#d8f6ff' },
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** PARALYSIS up to level lv (refreshes the timer when already there). */
export function paraTo(t, src, lv) {
  while (effectLvl(t, 'paralysis') < lv) if (!addEffect(t, 'paralysis', src)) break;
  const f = t.effects && t.effects.paralysis; if (f && f.t > 0) f.t = Math.max(f.t, 5);   // at the level already: just refresh the time
  return effectLvl(t, 'paralysis');
}
/** A jagged lightning bolt from (x, top) down to (x, y); seed keeps the zigzag still for one frame set. */
function bolt(ctx, x, top, y, L, a, seed, wd = 8) {
  const pts = []; const n = 9;
  for (let i = 0; i <= n; i++) { const u = i / n; pts.push([x + (i && i < n ? Math.sin(seed + i * 2.3) * 22 : 0), top + (y - top) * u]); }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
  for (const [w2, c, al] of [[wd * 2.6, L.c, 0.5], [wd, L.c2, 0.9], [wd * 0.35, WHITE, 1]]) { ctx.strokeStyle = rgba(c, al * a); ctx.lineWidth = w2; ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke(); }
  ctx.restore();
}
/** Electric blast at (x, y): dmg to every foe within r (+ PARALYSIS to lv when lv > 0), arcs, flash, sound. */
function shock(w, p, x, y, r, dmg, lv, L, run, isUlt) {
  for (const f of foesNearA(w, p, x, y, r)) {   // AREA blast (stealth rule: also hits + reveals vanish-hidden heroes)
    dealDamage(w, f, dmg, { source: p, kind: 'lightning', isSkill: !isUlt, isUlt: !!isUlt, knockback: 15, color: L.c, aoe: true });
    run.hits++;
    if (lv > 0 && live(f) && paraTo(f, p, lv) >= lv) run.para.add(f);
  }
  const seed = Math.random() * 10;
  spawnEffect(w, { x, y, life: 0.5, topLayer: true, top(e, ctx) {
    const u = e.t / 0.5, a = 1 - u, rr = r * (0.4 + 0.7 * Math.min(1, u * 3));
    ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
    glow(ctx, 0, 0, rr * 1.2, L.c, 0.5 * a); ctx.strokeStyle = rgba(L.c2, 0.9 * a); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.stroke();
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
    for (let i = 0; i < 8; i++) {   // arcs crackling outward
      const q = seed + i * TAU / 8; ctx.strokeStyle = rgba(i % 2 ? L.c2 : L.c, 0.9 * a); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y - 20);
      for (let j = 1; j <= 4; j++) { const d = rr * j / 4; ctx.lineTo(x + Math.cos(q) * d + Math.sin(seed * 7 + i + j) * 10, y - 20 + Math.sin(q) * d * SQ + Math.cos(seed * 5 + j) * 10); }
      ctx.stroke();
    }
    glow(ctx, x, y - 20, 40, WHITE, 0.8 * a);
    ctx.restore();
  } });
  w.particles.burst('spark', x, y - 20, 22, { colors: [WHITE, L.c, L.c2], speed: 2.2, r: 20 });
  w.fx.light(x, y - 20, r * 3, L.c, 0.8, 0.4); impactFx(w, x, y - 20, L.c, 1.2); w.shake(5, 0.18);
  sfx(w, 'thunder', x, { vol: 0.5, pitch: 1.1 + Math.random() * 0.2 });
}

export const ABILITIES_CAIMAO = {
  caimao_skill: { cast(world, p, aim) {
    const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
    let ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * b.reach * 0.6, ay = aim && aim.y != null ? aim.y : p.y;
    { const d = Math.hypot(ax - p.x, ay - p.y); if (d > b.reach) { ax = p.x + (ax - p.x) * b.reach / d; ay = p.y + (ay - p.y) * b.reach / d; } }
    if (Math.abs(ax - p.x) > 4) p.facing = ax > p.x ? 1 : -1;
    p.poseF = 3; p.poseT = 0.35; p.casting = Math.max(p.casting || 0, 0.2);
    floatLabel(world, p, 'THUNDER MINE', L.c); shout(p, 'mine', 0.6, 1.4);
    const mines = p._cmMines || (p._cmMines = []);
    while (mines.filter((m) => !m.gone).length >= b.max) { const old = mines.find((m) => !m.gone); old.boom = true; old.gone = true; }
    const run = { armed: false, fired: false, hits: 0, para: new Set() };
    const mine = { gone: false, boom: false, run };
    mines.push(mine);
    lob(world, p, ax, ay, 0.35, () => { run.armed = true; sfx(world, 'slash', ax, { vol: 0.25, pitch: 0.7 }); });
    spawnEffect(world, { x: ax, y: ay, life: b.life + 0.4, data: run, update(e, w) {
      if (!run.armed || run.fired) return;
      const hit = mine.boom || e.t > b.life + 0.35 ? null : foesNear(w, p, ax, ay, b.trig)[0];
      if (mine.boom || hit) { run.fired = true; mine.gone = true; shock(w, p, ax, ay, b.r, b.dmg, b.paraLv, L, run, false); e.t = Math.max(e.t, e.life - 0.01); }
      else if (e.t > b.life) mine.gone = true;
    }, ground(e, ctx, w) {
      if (!run.armed || run.fired || mine.gone) return;
      // hidden from foes: only a faint spark now and then on a small dark plate
      const T = (w && w.time) || e.t, bl = Math.max(0, Math.sin(T * 5)) ** 8;
      ctx.save(); ctx.fillStyle = 'rgba(30,30,40,0.35)'; ctx.beginPath(); ctx.ellipse(ax, ay, 13, 5, 0, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, ax, ay - 3, 10, L.c, 0.15 + 0.6 * bl); ctx.restore();
    } });
    return run;
  } },

  caimao_ult: { cast(world, p, aim) {
    const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
    let ax = aim.x, ay = aim.y;
    { const dx = ax - p.x, dy = ay - p.y, d = Math.hypot(dx, dy); if (d > b.reach) { ax = p.x + dx / d * b.reach; ay = p.y + dy / d * b.reach; } }
    const near = foesNear(world, p, ax, ay, b.r * 1.3);
    if (near.length) { ax = near.reduce((s, o) => s + o.x, 0) / near.length; ay = near.reduce((s, o) => s + o.y, 0) / near.length; }
    if (Math.abs(ax - p.x) > 4) p.facing = ax > p.x ? 1 : -1;
    p.casting = Math.max(p.casting || 0, 0.4); p.poseF = 3; p.poseT = 0.5;
    floatLabel(world, p, 'THUNDERSTORM BOMB', L.c); shout(p, 'storm', 1, 1.8, true);
    const run = { landed: false, bolts: 0, hits: 0, para: new Set() };
    const tBomb = (ctx, x, y, r, t) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 3, L.c, 0.7); ctx.restore(); drawBomb(ctx, x, y, r, t); if ((t * 20 | 0) % 2) bolt(ctx, x, y - r * 2.5, y + r, L, 0.8, t * 7, 2); };
    lob(world, p, ax, ay, b.flight, (w) => {
      run.landed = true;
      shock(w, p, ax, ay, b.r, b.dmg, 0, L, run, true);
      // storm clouds gather, then the two extra bolts crash down
      spawnEffect(w, { x: ax, y: ay, life: b.bolts * b.boltGap + 0.5, topLayer: true, data: { next: b.boltGap, flash: -1, seed: 0 }, update(e, w2) {
        const D = e.data;
        if (run.bolts < b.bolts && e.t >= D.next) {
          D.next += b.boltGap; run.bolts++; D.flash = e.t; D.seed = Math.random() * 10;
          shock(w2, p, ax, ay, b.r * 0.8, b.boltDmg, 0, L, run, true);
          if (w2.fx.flashScreen) w2.fx.flashScreen(L.c2, 0.15, 0.15);
        }
      }, top(e, ctx) {
        const D = e.data, a = Math.min(1, e.t * 4, (e.life - e.t) * 3);
        ctx.save(); glow(ctx, ax, ay - 420, 200, '#20202e', 0.6 * a); ctx.globalCompositeOperation = 'lighter'; glow(ctx, ax, ay - 420, 120, L.c, 0.15 * a); ctx.restore();   // the storm cloud
        if (D.flash >= 0 && e.t - D.flash < 0.22) bolt(ctx, ax, ay - 440, ay - 10, L, 1 - (e.t - D.flash) / 0.22, D.seed, 10);
      } });
    }, 16, tBomb);
    sfx(world, 'slash', p.x, { vol: 0.4, pitch: 0.9 });
    return run;
  } },
};
