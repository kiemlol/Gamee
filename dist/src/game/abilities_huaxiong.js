// HUA XIONG (C084, class spearman, spear; MyTeam Warlords 2026-10-27). Art = c069_dengai design #4 (assets/src/c084_huaxiong/install_hx_hero.py).
// User kit: "สกิลบัฟแล้ว โจมตีกายภาพจะดูดเลือด 3% ของ damage ที่ทำได้ 12 วิ / อัลติ เมื่อกดใช้ที่ศัตรู จะเป็นการล็อคศัตรูให้โจมตีกายภาพใส่เราอย่างเดียว
// ตัวเราก็จะโจมตีได้แต่กายภาพเท่านั้น จนกว่าตัวใดจะตายถึงหลุดสถานะ หรือหมดเวลา 10 วินาที ทำออร่าสวยๆ แสงสวยๆ".
//   basic          guanyu_basic (a wide spear sweep), his own basic stats
//   huaxiong_skill Blood Oath    for `dur` (12) s every PHYSICAL hit he lands heals him `steal` (3%) of the damage dealt (KIT_HOOKS.onHit.huaxiong);
//                                a crimson aura with blood motes flowing into him
//   huaxiong_ult   Iron Duel     aimed at a foe (the one nearest the aim within `reach`): that foe is CHALLENGED - it must attack only him
//                                (enemy.js taunt), its hits on anyone else do nothing and all its hits turn PHYSICAL (combat.js _hxDuelUntil /
//                                _hxDuelBy), and his own hits are physical only (_hxDuelSelfUntil) - until one of them falls or `dur` (10) s
//                                pass; he leaps beside it and BOTH are rooted + silenced, only trading basic attacks (2026-10-28); a glowing chain binds them, a duel ring burns around them
// Looks (stats.skill.style / stats.ult.style, 3 each): a Crimson (red + gold)   b Royal (violet + gold)   c Ember (orange + white)
import { spawnEffect } from './entity.js';
import { KIT_HOOKS, heal, targetsFor } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#ff2a3a', c2: '#ffd06a', d: '#3a0008' },
  b: { c: '#a04aff', c2: '#ffd06a', d: '#1a0030' },
  c: { c: '#ff7a1a', c2: '#fff0c8', d: '#3a1000' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

// Blood Oath: physical hits heal him a share of the damage
KIT_HOOKS.onHit.huaxiong = (world, p, target, dmg, opts) => {
  if (!(p._hxStealUntil > world.time) || !(dmg > 0)) return;
  if ((opts && opts.dmgType) === 'magic') return;
  const amt = dmg * (p._hxSteal || 0.03); if (amt <= 0) return;
  p._hxStolen = (p._hxStolen || 0) + (heal(world, p, amt, p) || 0);
};

// ================================================================================================== skill: Blood Oath
function skill(world, p) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  p._hxStealUntil = world.time + b.dur; p._hxSteal = b.steal;
  p.poseF = 2; p.poseT = 0.4; p.casting = Math.max(p.casting || 0, 0.2);
  floatLabel(world, p, `BLOOD OATH  LIFESTEAL ${Math.round(b.steal * 100)}%`, L.c2); shout(p, 'oath', 0.8, 1.4);
  world.fx.ring(p.x, p.y, 10, 140, L.c, 0.45, 10); world.particles.burst('spark', p.x, p.y - 60, 26, { colors: [WHITE, L.c2, L.c], speed: 2 });
  sfx(world, 'curse', p.x, { pitch: 1.1, vol: 0.4 }); sfx(world, 'buff', p.x, { pitch: 0.8, vol: 0.5 });
  if (p._hxFx && !p._hxFx.dead) p._hxFx.t = p._hxFx.life;
  p._hxFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, sortBias: -2, update(e) { if (gone(p) || p._hxFx !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
    ground(e, ctx, w) {   // a blood-oath seal
      if (p._hxFx !== e) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t;
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 80); g.addColorStop(0, rgba(L.c, 0.35 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 80, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(L.c2, 0.85 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 72, 0, TAU); ctx.stroke();
      ctx.rotate(T * 1.5); ctx.strokeStyle = rgba(L.c, 0.9 * k); ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, 0, 58, i * TAU / 3, i * TAU / 3 + 1.4); ctx.stroke(); }
      ctx.restore();
    }, render(e, ctx, w) {   // a crimson aura + blood motes spiralling into his chest
      if (p._hxFx !== e) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t, h = (p.height || 108) * (p.scaleK || 1);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - h * 0.5, h * 1.05, L.c, 0.42 * k);
      for (let i = 0; i < 12; i++) { const u = (T * 0.7 + i / 12) % 1, a = i * 2.4 + T * 3, r = h * 0.8 * (1 - u); glow(ctx, p.x + Math.cos(a) * r, p.y - h * 0.5 + Math.sin(a) * r * 0.5, 8, i % 2 ? L.c : L.c2, Math.sin(u * Math.PI) * k); }
      ctx.restore();
    }, lights(e, Lt) { if (p._hxFx === e) Lt.add(p.x, p.y - 50, 220, { color: L.c, intensity: 0.6, glow: 0.4 }); } });
}

// ================================================================================================== ult: Iron Duel
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  const ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 200, ay = aim && aim.y != null ? aim.y : p.y;
  let tgt = null, best = 1e9;
  for (const t of targetsFor(world, p.team || 'player')) { if (!live(t) || Math.hypot(t.x - p.x, t.y - p.y) > b.reach) continue; const d = Math.hypot(t.x - ax, t.y - ay); if (d < best) { best = d; tgt = t; } }
  const run = { target: tgt, ended: false };
  if (!tgt) { floatLabel(world, p, 'NO TARGET', L.c2); p.ultCharge = Math.max(p.ultCharge || 0, 100); return run; }
  const until = world.time + b.dur;
  tgt.taunt = { t: b.dur, by: p }; tgt.target = p;
  tgt._hxDuelUntil = until; tgt._hxDuelBy = p;
  p._hxDuelSelfUntil = until; p._hxDuelFoe = tgt;
  // LOCKED DUEL (user 2026-10-28: "ศัตรูที่โดน จะไม่เดินจะโจมตีปกติใส่คนปล่อย ยืนฟันปกติ ส่วนคนกดใช้ ก็ทำอะไรไม่ได้ ยืนฟันปกติเช่นกัน จนกว่า
  // จะหมดเวลาสกิลหรือใครตาย"): he leaps next to the foe, then BOTH are rooted on the spot and silenced (no skills / specials / dash) and only
  // trade basic attacks - player.js forces his swings at the foe; the foe's taunt keeps it swinging at him
  { const dir = tgt.x >= p.x ? 1 : -1, gap = Math.min(110, ((S(p).basic && S(p).basic.range) || 150) * 0.55) + (tgt.r || 22);
    p.x = tgt.x - dir * gap; p.y = tgt.y; p.facing = dir; tgt.facing = -dir; p.act && (p.act.on = false); }
  const pinP = { x: p.x, y: p.y }, pinT = { x: tgt.x, y: tgt.y };
  const lock = (w) => {
    p.x = pinP.x; p.y = pinP.y; tgt.x = pinT.x; tgt.y = pinT.y;
    const left = Math.max(0.05, until - w.time);
    for (const f of [p, tgt]) { if (f.status) f.status.root = Math.max(f.status.root || 0, Math.min(left, 0.2)); f._silenceUntil = Math.max(f._silenceUntil || 0, Math.min(until, w.time + 0.2)); }
    if (tgt.vx != null) { tgt.vx = 0; tgt.vy = 0; } if (p.vx != null) { p.vx = 0; p.vy = 0; }
    p.facing = tgt.x >= p.x ? 1 : -1; tgt.facing = -p.facing; tgt.target = p;
  };
  p.poseF = 3; p.poseT = 0.5;
  floatLabel(world, p, 'IRON DUEL', L.c2); shout(p, 'duel', 1, 1.8, true);
  floatLabel(world, tgt, 'CHALLENGED!', L.c2);
  world.shake && world.shake(8, 0.3); world.fx.flashScreen && world.fx.flashScreen(L.c, 0.12, 0.2);
  sfx(world, 'gong', p.x, { pitch: 0.8, vol: 0.6 }); sfx(world, 'shield', p.x, { pitch: 0.6, vol: 0.5 });
  const end = (w) => {
    if (run.ended) return; run.ended = true;
    if (tgt._hxDuelBy === p) { tgt._hxDuelUntil = 0; tgt._hxDuelBy = null; if (tgt.taunt && tgt.taunt.by === p) tgt.taunt.t = 0; }
    if (p._hxDuelFoe === tgt) { p._hxDuelSelfUntil = 0; p._hxDuelFoe = null; }
    if (w) w.fx.ring(p.x, p.y, 10, 120, L.c2, 0.3, 8);
  };
  run.end = end;
  spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.4, topLayer: true, update(e, w) {
    if (run.ended) { e.t = Math.max(e.t, e.life - 0.3); return; }
    if (gone(p) || !live(tgt) || e.t >= b.dur) { end(w); return; }   // one of them fell, or time is up
    lock(w);
    e.x = (p.x + tgt.x) / 2; e.y = (p.y + tgt.y) / 2;
  }, ground(e, ctx, w) {   // a burning duel ring around both fighters
    if (run.ended) return; const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5), R = Math.max(120, Math.hypot(p.x - tgt.x, p.y - tgt.y) * 0.6 + 80);
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 18;
    const g = ctx.createRadialGradient(0, 0, R * 0.3, 0, 0, R); g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(0.85, rgba(L.c, 0.25 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.c2, 0.85 * k); ctx.lineWidth = 3; ctx.setLineDash([20, 10]); ctx.lineDashOffset = -T * 50; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }, top(e, ctx, w) {   // a glowing chain of light between them + a crown of fire over the challenged foe
    if (run.ended) return; const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5);
    const ph = (p.height || 108) * (p.scaleK || 1), th = tgt.height || 80, x0 = p.x, y0 = p.y - ph * 0.55, x1 = tgt.x, y1 = tgt.y - th * 0.55;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16; ctx.lineCap = 'round';
    const n = Math.max(6, Math.round(Math.hypot(x1 - x0, y1 - y0) / 22));
    for (let i = 0; i <= n; i++) {   // chain links with a slight sag
      const u = i / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 18 + Math.sin(T * 6 + i) * 2;
      ctx.strokeStyle = rgba(i % 2 ? L.c2 : L.c, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y, 8, 5, Math.atan2(y1 - y0, x1 - x0) + (i % 2 ? Math.PI / 2 : 0), 0, TAU); ctx.stroke();
    }
    glow(ctx, x0, y0, 50, L.c, 0.5 * k); glow(ctx, x1, y1, 50, L.c, 0.5 * k);
    const cy = tgt.y - th - 20 + Math.sin(T * 4) * 3;   // the challenge mark over the foe
    ctx.strokeStyle = rgba(L.c2, 0.95 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x1 - 12, cy - 12); ctx.lineTo(x1 + 12, cy + 12); ctx.moveTo(x1 + 12, cy - 12); ctx.lineTo(x1 - 12, cy + 12); ctx.stroke();   // crossed blades
    glow(ctx, x1, cy, 26, L.c, 0.7 * k);
    ctx.restore();
  }, lights(e, Lt) { if (!run.ended) Lt.add(e.x, e.y - 50, 260, { color: L.c, intensity: 0.7, glow: 0.5 }); } });
  return run;
}

export const ABILITIES_HUAXIONG = {
  huaxiong_skill: { cast: skill },
  huaxiong_ult: { cast: ult },
};
