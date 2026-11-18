// YU JIN (C070, class shieldman, code SH; MyTeam Warlords 2026-10-24). Art = sword + shield soldier sh_soldier_m #10 (install_yj_hero.py).
// User kit: "สกิล ปาโล่ลงพื้นแบบหมู่ มีโอกาส stun 25% ความแรงเพิ่มขึ้นด้วยค่า DEF อัลติ บัฟหมู่ป้องกันเวท 100% 5 วินาที เพิ่มเลือด 1% ต่อวิ
// มีสัตว์เป็นหมีตัวเล็กคอยปกป้อง หมีจะรับดาเมจแทนบางครั้ง".
//   basic         shield_basic (Sword Cut), his own basic stats
//   yujin_skill   Shield Quake   he hurls his shield onto the aim point (<= reach): it slams the ground, every foe within r takes
//                                base + perDef x DEF (flatPower) and each one has a `stun` chance to be stunned for stunDur s
//   yujin_ult     Iron Wall of Wei  every ally (him included) for `dur` s: IMMUNE to magic damage (combat.js _yjWardUntil), heals
//                                `regen` of max HP every second, and a little BEAR cub guards each of them: every hit has a
//                                `bear` chance to be taken by the bear instead (0 damage, BEAR text)
// Looks (stats.skill.style, 3 to pick from; the ult keeps its gold ward + bears):
//   skill  (all: a comet-trailed glowing shield, a pillar of light on impact, a glowing disc, glowing cracks and shock rings)
//          a  Golden Quake    gold light + his sun sigil turning on the ground
//          b  Steel Thunder   steel-blue light + lightning arcs crackling out
//          c  Crimson Crash   red-orange light + embers flying up
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, applyStatus, heal, areaFoe } from './combat.js';
import { rng } from '../core/math.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { impactFx, sfx, floatLabel, handPos } from './abilities_fx.js';
import { alliesOf } from './abilities_v51.js';
import { defOf } from './abilities_shield_job.js';
import { COMPANION_KINDS } from './companion.js';
import { PupCompanion } from './abilities_merchant_job.js';

const TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important); }
const QUAKE = {
  a: { main: '#ffc030', core: '#fff8d8', alt: '#d89a40', dust: '#c8a070' },
  b: { main: '#7ab8ff', core: '#ffffff', alt: '#c8e4ff', dust: '#a8b8c8' },
  c: { main: '#ff5a2a', core: '#fff0d0', alt: '#ffa040', dust: '#a06040' },
};
const WARD = { main: '#ffd23a', core: '#ffffff', alt: '#fff0a0', magic: '#b080ff' };
// ---------------------------------------------------------------- Kinlang, the white-and-gold wolf (trait golden_wolf, user 2026-10-24:
// "ให้อิกิ๋มมี สัตว์เลี้ยงเป็น หมาป่าสีขาวขนแซมเหลือง คอยช่วยต่อสู้และป้องกัน"). Snowy's companion rules (PupCompanion / Kuri): follows him, bites
// foes near him (dmg), takes `share` of his damage (KO at 0 HP -> back after `respawn` s) and every howlCd s HOWLS: the nearest foe
// within howlR is stunned howlStun s. Art = pets/yujin_wolf_0..4 (assets/src/pets_tiger/yujin_wolf.txt).
class GoldWolfCompanion extends PupCompanion {
  constructor(owner, def) {
    super(owner, def);
    this.pup = 'yujin_wolf'; this.companionId = 'goldwolf'; this.yipText = 'AWOOO!'; this.yipCd = 3;
  }
  update(dt, world) {
    const d = this.def; d.yipCd = d.howlCd; d.yipR = d.howlR; d.yipStun = d.howlStun;
    super.update(dt, world);
  }
}
COMPANION_KINDS.goldwolf = (owner, def) => new GoldWolfCompanion(owner, def);

/** Shield Quake damage before crits: base + perDef x his DEF. */
export function quakeDamage(p) { const b = S(p).skill; return b.base + b.perDef * defOf(p); }

export const ABILITIES_YUJIN = {
  yujin_skill: { cast(world, p, aim) {
    const b = S(p).skill, style = b.style || 'a', F = QUAKE[style] || QUAKE.a;
    let tx = aim.x != null ? aim.x : p.x + p.facing * 260, ty = aim.y != null ? aim.y : p.y;
    const dx = tx - p.x, dy = ty - p.y, dl = Math.hypot(dx, dy);
    if (dl > b.reach) { tx = p.x + dx / dl * b.reach; ty = p.y + dy / dl * b.reach; }
    if (world.clampPoint) { const c = world.clampPoint(tx, ty); if (c) { tx = c.x; ty = c.y; } }
    p.casting = Math.max(p.casting || 0, 0.25); p.poseF = 3; p.poseT = 0.4;
    floatLabel(world, p, 'SHIELD QUAKE', F.alt); shout(p, 'quake', 0.8, 1.4, true);
    const m = handPos(p, Math.atan2(ty - p.y, tx - p.x)), fly = b.fly, run = { hits: 0, stunned: 0, dmg: quakeDamage(p) };
    sfx(world, 'dash', p.x, { pitch: 0.8 });
    return spawnEffect(world, { x: tx, y: ty, life: fly + 1.1, run, data: { landed: false }, update(e, w) {
      if (e.t < fly || e.data.landed) return;
      e.data.landed = true;
      for (const t of targetsFor(w, p.team || 'player').filter(liveA)) {
        const R = b.r + (t.r || 0), ex = (t.x - tx) / R, ey = (t.y - ty) / (R * SQ);
        if (ex * ex + ey * ey > 1) continue;
        run.hits++;
        dealDamage(w, t, run.dmg, { source: p, kind: 'phys', isSkill: true, flatPower: true, knockback: b.knockback, from: { x: tx, y: ty }, color: F.main, aoe: true });
        if (rng.chance(b.stun)) { applyStatus(t, { stun: b.stunDur, source: p }); run.stunned++; floatLabel(w, t, 'STUN', F.alt); }
        impactFx(w, t.x, t.y - (t.height || 80) * 0.5, F.main, 0.8);
      }
      w.fx.ring(tx, ty, 10, b.r * 1.15, F.main, 0.45, 10); w.fx.ring(tx, ty, 10, b.r * 0.7, F.core, 0.3, 6);
      w.fx.light(tx, ty - 20, b.r * 2, F.main, 0.4, 1);
      w.particles.burst('dust', tx, ty, 16, { r: b.r * 0.6 });
      w.particles.burst('spark', tx, ty - 20, 20, { colors: [F.core, F.main, F.alt], speed: 1.6 });
      w.shake(9, 0.25); w.hitstop(0.05);
      sfx(w, 'hit_heavy', tx, { vol: 0.9, pitch: 0.6 }); sfx(w, 'explosion', tx, { vol: 0.35, pitch: 1.4 });
    }, ground(e, ctx) {
      if (e.t < fly) return;
      const u = e.t - fly, k = Math.max(0, 1 - u / 1.1), grow = Math.min(1, u / 0.18);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(tx, ty); ctx.scale(1, SQ);
      // a glowing disc of light under the slam
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, b.r * 1.15);
      g.addColorStop(0, rgba(F.core, 0.75 * k)); g.addColorStop(0.35, rgba(F.main, 0.55 * k)); g.addColorStop(1, rgba(F.main, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r * 1.15 * grow, 0, TAU); ctx.fill();
      // glowing cracks: a wide coloured glow line + a thin white-hot core
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const [lw, col, al] of [[14, F.main, 0.55], [5, F.alt, 0.9], [2, F.core, 1]]) {
        ctx.strokeStyle = rgba(col, al * k); ctx.lineWidth = lw;
        for (let i = 0; i < 9; i++) {
          const a = i * TAU / 9 + 0.3;
          ctx.beginPath(); ctx.moveTo(0, 0);
          for (let s2 = 1; s2 <= 4; s2++) { const r = b.r * s2 / 4 * grow, q = a + Math.sin(i * 7 + s2) * 0.3; ctx.lineTo(Math.cos(q) * r, Math.sin(q) * r); }
          ctx.stroke();
        }
      }
      // expanding shock rings
      for (let i = 0; i < 2; i++) { const r = b.r * (0.4 + Math.min(1, u * (2.4 - i * 0.6)) * 0.85); ctx.strokeStyle = rgba(i ? F.core : F.main, 0.9 * k); ctx.lineWidth = i ? 3 : 8; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); }
      if (style === 'a') {   // the golden sun sigil of his shield, turning on the ground
        ctx.rotate(u * 1.5); ctx.strokeStyle = rgba(F.core, 0.9 * k); ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, b.r * 0.32, 0, TAU); ctx.stroke();
        for (let i = 0; i < 12; i++) { const q = i * TAU / 12; ctx.beginPath(); ctx.moveTo(Math.cos(q) * b.r * 0.38, Math.sin(q) * b.r * 0.38); ctx.lineTo(Math.cos(q) * b.r * 0.55, Math.sin(q) * b.r * 0.55); ctx.stroke(); }
      }
      ctx.restore();
    }, top(e, ctx) {
      const f = e.t < fly, u = Math.min(1, e.t / fly), arc = (v) => [m.x + (tx - m.x) * v, (m.y - m.z) + (ty - 20 - (m.y - m.z)) * v - Math.sin(v * Math.PI) * 140];
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      if (f) {   // a comet trail of light behind the flying shield
        for (let i = 1; i <= 8; i++) { const v = Math.max(0, u - i * 0.05), [x2, y2] = arc(v); glow(ctx, x2, y2, 34 - i * 3, i < 3 ? F.core : F.main, 0.55 * (1 - i / 9)); }
      } else {   // the impact: a pillar of light shooting up from the shield, then fading
        const v = e.t - fly, k = Math.max(0, 1 - v / 0.7), h2 = 300 * Math.min(1, v / 0.1);
        const gp = ctx.createLinearGradient(tx, ty, tx, ty - h2);
        gp.addColorStop(0, rgba(F.core, 0.9 * k)); gp.addColorStop(0.4, rgba(F.main, 0.55 * k)); gp.addColorStop(1, rgba(F.main, 0));
        ctx.fillStyle = gp; ctx.fillRect(tx - 34 * (0.6 + k * 0.4), ty - h2, 68 * (0.6 + k * 0.4), h2);
        glow(ctx, tx, ty - 30, b.r * 0.9, F.main, 0.6 * k); glow(ctx, tx, ty - 20, 60, F.core, 0.9 * k);
        if (style === 'b') {   // blue lightning arcs crackling out
          ctx.strokeStyle = rgba(F.core, 0.95 * k); ctx.lineWidth = 3;
          for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + v * 3; let x = tx, y = ty - 20; ctx.beginPath(); ctx.moveTo(x, y);
            for (let s2 = 1; s2 <= 4; s2++) { x = tx + Math.cos(a) * b.r * 0.25 * s2 + Math.sin(i * 9 + s2 * 5 + v * 40) * 10; y = ty - 20 + Math.sin(a) * b.r * 0.12 * s2 + Math.cos(i * 4 + s2 * 7 + v * 40) * 8; ctx.lineTo(x, y); } ctx.stroke(); }
        } else if (style === 'c') {   // embers flying up
          for (let i = 0; i < 14; i++) { const q = ((v * 1.5 + i / 14) % 1), x = tx + Math.sin(i * 2.7) * b.r * 0.7 * (0.3 + q), y = ty - 10 - q * 160 - Math.cos(i) * 20; glow(ctx, x, y, 7 * (1 - q) + 3, i % 2 ? F.alt : F.main, (1 - q) * k); }
        }
      }
      ctx.restore();
      // the shield itself (spinning in the air, then lying on the ground), glowing
      const [x, y] = arc(u), k = f ? 1 : Math.max(0, 1 - (e.t - fly) / 1.1);
      ctx.save(); ctx.translate(x, y); ctx.rotate(f ? e.t * 20 : 0); ctx.scale(1, f ? 1 : SQ);
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 70, F.main, 0.85 * k); glow(ctx, 0, 0, 30, F.core, 0.8 * k);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = rgba('#f4ead0', 0.95 * k); ctx.strokeStyle = rgba(F.main, 0.95 * k); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(0, 0, 18, 30, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = rgba('#d8a030', 0.95 * k); ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fill();
      ctx.restore();
    }, lights(e, L) { if (e.t >= fly && e.t < fly + 0.8) L.add(tx, ty - 40, b.r * 2, { color: F.main, intensity: 0.8 * (1 - (e.t - fly) / 0.8), glow: 0.5 }); } });
  } },

  yujin_ult: { cast(world, p) {
    const b = S(p).ult, h = p.height || 100;
    p.casting = Math.max(p.casting || 0, 0.35); p.poseF = 2; p.poseT = 0.6;
    floatLabel(world, p, 'IRON WALL OF WEI', WARD.alt); shout(p, 'wall', 1, 2, true);
    world.fx.ring(p.x, p.y, 20, 360, WARD.main, 0.6, 10); world.fx.flashScreen('#fff2c0', 0.2, 0.25);
    sfx(world, 'buff', p.x, { vol: 0.8, pitch: 0.7 }); sfx(world, 'shield', p.x, { vol: 0.6, pitch: 0.8 });
    const allies = alliesOf(world), run = { allies: allies.length, healed: 0, blocked: 0 };
    for (const a of allies) {
      a._yjWardUntil = world.time + b.dur; a._yjBearChance = b.bear; a._yjRun = run;
      const bear = { side: a === p ? -1 : (rng.next() < 0.5 ? -1 : 1), hit: -9 };
      a._yjBear = bear;
      world.particles.burst('holy', a.x, a.y - (a.height || 100) * 0.6, 10, { r: 30, colors: [WARD.core, WARD.alt, WARD.main] });
      spawnEffect(world, { x: a.x, y: a.y, life: b.dur, data: { acc: 0 }, update(e, w, dt) {
        if (gone(a) || !(a._yjWardUntil > w.time)) { e.t = e.life; return; }
        e.x = a.x; e.y = a.y; e.data.acc += dt;
        while (e.data.acc >= 1) { e.data.acc -= 1; run.healed += heal(w, a, a.maxHp * b.regen, p) || 0; }
      }, ground(e, ctx, w) {
        const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2), ah = a.height || 100;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(a.x, a.y + 2); ctx.scale(1, SQ);
        glow(ctx, 0, 0, 80, WARD.main, 0.5 * k);
        ctx.strokeStyle = rgba(WARD.alt, 0.9 * k); ctx.lineWidth = 3;
        for (let i = 0; i < 6; i++) { const a0 = e.t * 1.2 + i * TAU / 6; ctx.beginPath(); ctx.arc(0, 0, 46, a0, a0 + 0.6); ctx.stroke(); }
        ctx.restore();
        // (the little guardian bear sprite is gone - user 2026-10-28: "yu jin ตอนกดอัลติมันมีเต่าหรืออะไรออกมาด้วยให้เอาออก"; the ward's guard
        // chance stays: a blocked hit flashes the dome gold instead, bear.hit = world time from combat.js)
        if (w && w.time - bear.hit < 0.35) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, a.x, a.y - ah * 0.5, ah * 0.8, WARD.alt, 0.6 * (1 - (w.time - bear.hit) / 0.35)); ctx.restore(); }
      }, top(e, ctx) {
        const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2), ah = a.height || 100;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        // a golden dome with a violet anti-magic shimmer
        ctx.strokeStyle = rgba(WARD.main, 0.55 * k); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(a.x, a.y - ah * 0.5, ah * 0.55, ah * 0.7, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = rgba(WARD.magic, (0.25 + 0.2 * Math.sin(e.t * 8)) * k); ctx.lineWidth = 6;
        ctx.beginPath(); ctx.ellipse(a.x, a.y - ah * 0.5, ah * 0.6, ah * 0.75, 0, 0, TAU); ctx.stroke();
        for (let i = 0; i < 3; i++) { const q = (e.t * 0.8 + i / 3) % 1; glow(ctx, a.x + Math.sin(i * 2 + e.t * 3) * ah * 0.3, a.y - q * ah * 1.1, 8, '#7aff8a', Math.sin(q * Math.PI) * 0.8 * k); }   // heal sparkles
        ctx.restore();
      }, lights(e, L) { L.add(a.x, a.y - 50, 180, { color: WARD.main, intensity: 0.35, glow: 0.3 }); } });
    }
    return run;
  } },
};
