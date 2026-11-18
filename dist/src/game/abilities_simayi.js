// SIMA YI (C020, class mage/strategist, code AD; MyTeam Warlords 2026-10-25). Art = c020_simayi #3, the wolf-head staff (assets/src/c020_simayi/install_smy_hero.py).
// User kit: "มีสกิลปล่อยจิ้งจอกหลากสีเรืองแสงโจมตีใส่ศัตรู ทำให้มีโอกาสติดใบ้ใช้เวทไม่ได้ 3 วิ สกิลหมู่ ทำสวยๆ
//            สกิลอัลติ บัฟเพิ่มพลังป้องกันและโจมตีเวท 25% นาน 10 วิ".
//   basic          magefire_basic-style orb (his own basic stats)
//   simayi_skill   Spirit Fox Pack  `foxes` glowing foxes in many colours leap out of his staff, each one runs at a different foe within
//                                   `range` of him (the nearest first; more foxes than foes = the extra ones go to the nearest again):
//                                   each bite = dmg, `chance` (30%) to SILENCE (ใบ้, abilities_zhangliang.js silence) `silence` (3) s
//   simayi_ult     Wolf's Aegis     he and every ally within r: +`def` (25%) DEF and M.DEF (combat.js _smyDef) and +`matk` (25%) MAGIC
//                                   damage (combat.js _smyMatk) for `dur` (10) s
// Looks (user: "ทำสกิล 5 แบบให้เลือก"): stats.skill.style / stats.ult.style
//   skill  a  Rainbow Pack     five foxes each in its own bright colour, long light trails
//          b  Nine Tails       big foxes with nine glowing tails fanning behind them
//          c  Foxfire          foxes made of floating fox-fire wisps, flames flicker off them
//          d  Crystal Foxes    faceted prism foxes, a sparkle trail and a prism burst on the bite
//          e  Talisman Gate    a glowing paper-talisman ring opens at his staff and the foxes leap out of it, seal runes on the bite
//   ult    a  Violet Wolf      a violet wolf-head crest glows over every buffed ally
//          b  Gold Dome        a gold-and-violet magic dome shimmers round each ally
//          c  Rune Circle      a turning circle of gold runes under each ally
//          d  Moon Aura        a pale moonlight aura with rising sparkles
//          e  Shadow Wolves    two ghostly wolves circle each ally
import { spawnEffect } from './entity.js';
import { dealDamage } from './combat.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { impactFx, sfx, floatLabel, handPos, muzzleFx } from './abilities_fx.js';
import { silence } from './abilities_zhangliang.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5;
const VIOLET = '#9a6aff', GOLD = '#ffd25a', WHITE = '#ffffff', LILAC = '#e2d0ff', MOON = '#dfe8ff';
const RAINBOW = ['#3ae8ff', '#b07aff', '#ffd25a', '#ff8a3a', '#6aff8a', '#ff6ab0', '#7ab0ff'];
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function neon(ctx, c = VIOLET) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
function foesOf(world, p) { return (p.team && p.team !== 'player' ? world.players.filter((q) => q.team !== p.team) : world.enemies).filter(live); }

/** One running fox at (x, y) facing `dir` (+1 right / -1 left), colour c, size k, run phase ph, `tails` tails. */
function fox(ctx, x, y, dir, c, k, ph, tails = 1, body = null) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir * k * 1.6, k * 1.6);   // drawn big: the foxes are the show
  const leg = Math.sin(ph * 14) * 6;
  ctx.fillStyle = body || c;
  for (let i = 0; i < tails; i++) {   // tails fan out behind
    const q = Math.PI + (i - (tails - 1) / 2) * 0.28 + Math.sin(ph * 6 + i) * 0.08;
    ctx.beginPath(); ctx.ellipse(-18 + Math.cos(q) * 16, -4 + Math.sin(q) * 10, 20, 7, q, 0, TAU); ctx.fill();
  }
  ctx.beginPath(); ctx.ellipse(0, 0, 20, 10, 0, 0, TAU); ctx.fill();   // body
  ctx.beginPath(); ctx.moveTo(14, -6); ctx.lineTo(34, 0); ctx.lineTo(16, 8); ctx.closePath(); ctx.fill();   // muzzle
  ctx.beginPath(); ctx.moveTo(16, -6); ctx.lineTo(18, -22); ctx.lineTo(24, -6); ctx.closePath(); ctx.fill();   // ear
  ctx.beginPath(); ctx.moveTo(10, -6); ctx.lineTo(10, -20); ctx.lineTo(17, -6); ctx.closePath(); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = body || c;
  ctx.beginPath(); ctx.moveTo(10, 6); ctx.lineTo(14 + leg, 18); ctx.moveTo(-10, 6); ctx.lineTo(-14 - leg, 18); ctx.stroke();
  ctx.fillStyle = WHITE; ctx.beginPath(); ctx.arc(22, -2, 2.2, 0, TAU); ctx.fill();   // eye
  ctx.restore();
}

// ---------------------------------------------------------------- skill looks (redone 2026-10-25, user: "สกิลจิ้งจอก 5 แบบ โคตรน่าเกลียด ทำใหม่"):
// painted fox sprites skills/simayi_fox_<look>_<1..5>.png (cyan, violet, gold, orange, green; cut by assets/src/c020_simayi/fox/cut_fox.py)
// + afterimage trails and per-look extras. x, y = the fox's body, d = facing, c = colour, n = sprite 1..5, T = age, rot = tilt
const FOX_PX = 160;   // the sprites' height on disk
function foxSprite(ctx, look, n, x, y, d, h, rot, alpha = 1) {
  drawSprite(ctx, `skills/simayi_fox_${look}_${n}`, x, y, { raw: true, scale: h / FOX_PX, ax: 0.5, ay: 0.55, flip: d < 0, rot: d < 0 ? -rot : rot, alpha });
}
const FOX = {
  a: { h: 92 },   // Rainbow Pack: light-ribbon foxes, long glowing afterimages
  b: { h: 120,    // Nine Tails: big kitsune, a soft halo
       extra(ctx, x, y, d, c, T) { glow(ctx, x - d * 30, y - 6, 70, c, 0.35); } },
  c: { h: 96,     // Foxfire: fox-fire wisps circle the fox and drip off its trail
       extra(ctx, x, y, d, c, T) { for (let j = 0; j < 5; j++) { const q = T * 8 + j * TAU / 5; glow(ctx, x + Math.cos(q) * 46, y + Math.sin(q) * 22 - 10, 11, j % 2 ? '#ffb04a' : c, 0.8); glow(ctx, x + Math.cos(q) * 46, y + Math.sin(q) * 22 - 10, 4, WHITE, 0.9); } } },
  d: { h: 96,     // Crystal Foxes: prism glints flash on the body
       extra(ctx, x, y, d, c, T) { for (let j = 0; j < 3; j++) { const k = Math.max(0, Math.sin(T * 11 + j * 2.1)); if (k > 0.3) { const gx = x + (j - 1) * 26 * d, gy = y - 14 + j * 6; glow(ctx, gx, gy, 16 * k, WHITE, 0.9 * k); ctx.strokeStyle = rgba(WHITE, k); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(gx - 12 * k, gy); ctx.lineTo(gx + 12 * k, gy); ctx.moveTo(gx, gy - 12 * k); ctx.lineTo(gx, gy + 12 * k); ctx.stroke(); } } } },
  e: { h: 96,     // Talisman Gate: ink foxes leap out of a talisman ring at the staff
       gate(ctx, x, y, a, T) {
         ctx.save(); ctx.translate(x, y); ctx.rotate(T * 2); neon(ctx, GOLD);
         ctx.strokeStyle = rgba(GOLD, 0.9 * a); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 46, 0, TAU); ctx.stroke();
         for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i * TAU / 8); ctx.fillStyle = rgba('#fff4d0', 0.95 * a); ctx.fillRect(40, -6, 18, 12); ctx.fillStyle = rgba('#c03a2a', 0.95 * a); ctx.fillRect(46, -2, 6, 4); ctx.restore(); }
         ctx.restore();
       } },
};
function biteFx(w, t, look, c) {
  const x = t.x, y = hy(t);
  impactFx(w, x, y, c, 0.9); w.fx.ring(x, t.y, 8, 70, c, 0.3, 5);
  w.particles.burst('spark', x, y, look === 'd' ? 18 : 10, { colors: [WHITE, c, GOLD], speed: 1.5 });
  if (look === 'c') w.particles.burst('ember', x, y, 10, { r: 20, speed: 1.4 });
  if (look === 'e') spawnEffect(w, { x, y, life: 0.6, render(e, ctx) {
    const a = 1 - e.t / 0.6; ctx.save(); ctx.translate(x, y); ctx.rotate(e.t * 3); neon(ctx, GOLD);
    ctx.strokeStyle = rgba(GOLD, a); ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i <= 5; i++) { const q = -Math.PI / 2 + i * TAU * 2 / 5; const px = Math.cos(q) * 34, py = Math.sin(q) * 34; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke();
    ctx.restore();
  } });
}

// ---------------------------------------------------------------- ult looks: the aura on one buffed hero q (a = fade, T = time)
const AEGIS = {
  a(ctx, q, a, T) {   // Violet Wolf
    const x = q.x, y = q.y - (q.height || 90) - 28 + Math.sin(T * 3) * 3;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx); glow(ctx, x, y, 30, VIOLET, 0.6 * a);
    ctx.fillStyle = rgba(LILAC, 0.9 * a); ctx.beginPath(); ctx.moveTo(x - 14, y - 4); ctx.lineTo(x - 10, y - 18); ctx.lineTo(x - 4, y - 8); ctx.lineTo(x + 4, y - 8); ctx.lineTo(x + 10, y - 18); ctx.lineTo(x + 14, y - 4); ctx.lineTo(x, y + 14); ctx.closePath(); ctx.fill();
    glow(ctx, x, q.y - 40, 50, VIOLET, 0.25 * a); ctx.restore();
  },
  b(ctx, q, a, T) {   // Gold Dome
    const x = q.x, y = q.y, h = (q.height || 90) * 0.75;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, GOLD);
    ctx.strokeStyle = rgba(GOLD, (0.55 + Math.sin(T * 5) * 0.2) * a); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y - h * 0.55, h * 0.7, h, 0, Math.PI, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(VIOLET, 0.5 * a); ctx.beginPath(); ctx.ellipse(x, y, h * 0.7, h * 0.7 * SQ, 0, 0, TAU); ctx.stroke(); ctx.restore();
  },
  c(ctx, q, a, T) {   // Rune Circle
    ctx.save(); ctx.translate(q.x, q.y); ctx.scale(1, SQ); ctx.rotate(T * 1.5); ctx.globalCompositeOperation = 'lighter'; neon(ctx, GOLD);
    ctx.strokeStyle = rgba(GOLD, 0.85 * a); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 48, 0, TAU); ctx.stroke();
    for (let i = 0; i < 8; i++) { const r = i * TAU / 8; ctx.fillStyle = rgba(i % 2 ? VIOLET : GOLD, 0.9 * a); ctx.fillRect(Math.cos(r) * 40 - 4, Math.sin(r) * 40 - 4, 8, 8); }
    ctx.restore();
  },
  d(ctx, q, a, T) {   // Moon Aura
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, q.x, q.y - 45, 60, MOON, 0.35 * a);
    for (let i = 0; i < 6; i++) { const u = (T * 0.7 + i / 6) % 1; glow(ctx, q.x + Math.sin(i * 2.3) * 26, q.y - u * 110, 5 * (1 - u) + 2, i % 2 ? MOON : LILAC, 0.9 * a * (1 - u)); }
    ctx.restore();
  },
  e(ctx, q, a, T) {   // Shadow Wolves
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 2; k++) { const r = T * 2.5 + k * Math.PI, x = q.x + Math.cos(r) * 46, y = q.y - 10 + Math.sin(r) * 18; glow(ctx, x, y, 30, VIOLET, 0.5 * a); foxSprite(ctx, 'a', 2, x, y, -Math.sin(r) >= 0 ? 1 : -1, 58, 0, 0.85 * a); }   // the painted violet spirit fox (user pick ult 5)
    ctx.restore();
  },
};

export const ABILITIES_SIMAYI = {
  simayi_skill: { cast(world, p, aim) {
    const b = S(p).skill, look = FOX[b.style] ? b.style : 'a', st = FOX[look];
    const foes = foesOf(world, p).filter((t) => Math.hypot(t.x - p.x, t.y - p.y) <= b.range).sort((u, v) => Math.hypot(u.x - p.x, u.y - p.y) - Math.hypot(v.x - p.x, v.y - p.y));
    const run = { bites: 0, silenced: 0, targets: new Set() };
    p.casting = Math.max(p.casting || 0, 0.3); p.poseF = 3; p.poseT = 0.45;
    floatLabel(world, p, 'SPIRIT FOX PACK', GOLD); shout(p, 'fox', 0.8, 1.6);
    const m = handPos(p, aim ? aim.angle : 0); muzzleFx(world, m.x, m.y - m.z, -Math.PI / 2, VIOLET, 1.3);
    world.fx.light(m.x, m.y - m.z, 260, VIOLET, 0.5, 0.7); sfx(world, 'holy', p.x, { pitch: 1.3, vol: 0.7 });
    const sx = m.x, sy = m.y - m.z;
    if (look === 'e') spawnEffect(world, { x: sx, y: sy, life: 0.9, topLayer: true, top(e, ctx) { FOX.e.gate(ctx, sx, sy, Math.min(1, e.t * 6, (0.9 - e.t) * 3), e.t); } });
    for (let i = 0; i < b.foxes; i++) {
      const t = foes.length ? foes[i % foes.length] : null;
      const n = (i % 5) + 1, c = RAINBOW[i % 5], delay = i * 0.07, side = (i % 2 ? 1 : -1) * (20 + i * 8);
      const tr = [];
      // no foe in range: the fox runs out along the aim and fades
      const fx0 = { x: sx + (aim ? Math.cos(aim.angle) : p.facing) * b.range * 0.6, y: sy + (aim ? Math.sin(aim.angle) : 0) * b.range * 0.6 };
      spawnEffect(world, { x: sx, y: sy, life: delay + b.travel + 0.35, topLayer: true, update(e, w) {
        const u = Math.min(1, Math.max(0, (e.t - delay) / b.travel));
        const tx = t && live(t) ? t.x : fx0.x, ty = t && live(t) ? hy(t) : fx0.y;
        const arc = Math.sin(u * Math.PI);
        e.x = sx + (tx - sx) * u + 0; e.y = sy + (ty - sy) * u - arc * 60 + arc * side * 0.4;
        if (e.t > delay) { tr.push([e.x, e.y]); if (tr.length > 12) tr.shift(); }
        if (u >= 1 && !e.bit) {
          e.bit = true;
          if (t && live(t)) {
            dealDamage(w, t, b.dmg, { source: p, kind: 'magic', isSkill: true, color: c, flash: 0.08 });
            run.bites++; run.targets.add(t); biteFx(w, t, look, c);
            if (rng.next() < b.chance) { if (!(t._silenceUntil > w.time)) run.silenced++; silence(w, t, b.silence); }
          }
        }
      }, top(e, ctx) {
        if (e.t < delay || tr.length < 2) return;
        const a = e.bit ? Math.max(0, 1 - (e.t - delay - b.travel) / 0.35) : Math.min(1, (e.t - delay) * 8), T = e.t;
        const [px, py] = tr[tr.length - 2], d = e.x >= px ? 1 : -1, rot = Math.max(-0.5, Math.min(0.5, Math.atan2(e.y - py, Math.abs(e.x - px) + 0.01)));
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let j = 0; j < tr.length - 1; j += 2) { const k = (j + 1) / tr.length; foxSprite(ctx, look, n, tr[j][0], tr[j][1], d, st.h * (0.8 + 0.2 * k), rot, 0.32 * k * a); }   // glowing afterimages
        glow(ctx, e.x, e.y, st.h * 0.7, c, 0.45 * a);
        if (st.extra) st.extra(ctx, e.x, e.y, d, c, T);
        ctx.globalCompositeOperation = 'source-over';
        foxSprite(ctx, look, n, e.x, e.y, d, st.h, rot, a);   // the fox itself, solid
        ctx.globalCompositeOperation = 'lighter';
        foxSprite(ctx, look, n, e.x, e.y, d, st.h, rot, 0.35 * a);   // + a glow pass
        ctx.restore();
      } });
    }
    return run;
  } },

  simayi_ult: { cast(world, p) {
    const b = S(p).ult, look = AEGIS[b.style] ? b.style : 'a', until = world.time + b.dur;
    const team = world.players.filter((q) => !gone(q) && (q.team || 'player') === (p.team || 'player') && Math.hypot(q.x - p.x, q.y - p.y) <= b.r);
    for (const q of team) { q._smyDef = b.def; q._smyMatk = b.matk; q._smyUntil = until; floatLabel(world, q, `DEF +${Math.round(b.def * 100)}%  M.ATK +${Math.round(b.matk * 100)}%`, LILAC); }
    floatLabel(world, p, "WOLF'S AEGIS", VIOLET); shout(p, 'aegis', 1, 2, true);
    p.casting = Math.max(p.casting || 0, 0.4); p.poseF = 3; p.poseT = 0.5;
    world.fx.ring(p.x, p.y, 20, b.r, VIOLET, 0.55, 10); world.fx.ring(p.x, p.y, 10, b.r * 0.6, GOLD, 0.4, 6);
    world.particles.burst('holy', p.x, p.y - 50, 24, { r: 50, colors: [WHITE, LILAC, GOLD] });
    sfx(world, 'blessing', p.x, { pitch: 0.8, vol: 0.7 }); sfx(world, 'holy', p.x, { pitch: 0.7, vol: 0.5 });
    return spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, data: { team }, update(e) { e.x = p.x; e.y = p.y; },
      top(e, ctx, w) {
        const a = Math.min(1, e.t * 4, (b.dur - e.t) * 2), T = (w && w.time) || e.t;
        for (const q of e.data.team) if (!gone(q) && q._smyUntil > w.time) AEGIS[look](ctx, q, a, T);
      },
      lights(e, L) { L.add(p.x, p.y - 50, 220, { color: VIOLET, intensity: 0.4, glow: 0.3 }); } });
  } },
};
