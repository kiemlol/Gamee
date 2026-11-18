// CAO REN (C017, class shieldman, code SH; MyTeam Warlords 2026-10-24). Art = sword + shield soldier sh_soldier_m2 #7 (install_cr_hero.py),
// his white bear = pets/white_bear_0..3 (assets/src/pets_tiger). User kit: "สกิลหมู่ป้องกันเวท 50% เพิ่มเลือด 1% ทุกๆ 2 วิ สกิล 8 วิ
// อัลติ ดูดความเสียหายเพื่อนๆรอบๆตัวเข้ามาที่ตัวเอง 12 วินาที เพิ่มเลือด 1% ทุกๆ 2 วิ สัตว์เลี้ยงหมีขาวตัวใหญ่ มีโอกาส 50% ที่หมีขาวจะรับความเสียหายแทน".
//   basic         shield_basic (Sword Cut), his own basic stats
//   caoren_skill  Jade Aegis      every ally within r (him included) for `dur` s: magic damage taken x (1 - mres) (combat.js _crWardUntil)
//                                 and heals `regen` of max HP every `every` s
//   caoren_ult    Great Wall of Fan Castle  for `dur` s every hit on an ally within r of him is TAKEN BY HIM instead (combat.js
//                                 _crLinkTo: the hit is re-dealt to Cao Ren), he and those allies heal `regen` every `every` s, and his
//                                 big WHITE BEAR stands beside him: every hit on him has a `bear` chance to be taken by the bear (0 damage)
// Looks (stats.skill.style, 3 to pick from, all glowing; the ult keeps its jade-gold chains + white bear):
//   skill  a  Jade Aegis      a glowing jade-green dome + rising jade leaves
//          b  Moon Ward       a silver-white crescent halo + soft moon motes
//          c  Phoenix Veil    a gold-orange feather veil + ember sparks
import { spawnEffect } from './entity.js';
import { heal } from './combat.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';
import { alliesOf } from './abilities_v51.js';
import { COMPANION_KINDS } from './companion.js';
import { PupCompanion } from './abilities_merchant_job.js';

// ---------------------------------------------------------------- Snow, his big white bear (kit passive white_bear, user 2026-10-24:
// "โจหยินยังไม่มีสัตว์เลี้ยงขึ้นมา"). PupCompanion rules like Snowy: follows him, swipes foes near him, takes `share` of his damage and every
// roarCd s ROARS at the nearest foe within roarR: a roarStun s stun. Art = white bear CUB pets/white_bear_0..4 (0 idle, 1-2 walk, 3 swipe, 4 KO;
// user: "วาดหมีขาวใหม่ขอเป็นตัวเด็ก", prompt assets/src/pets_tiger/white_bear_cub.txt; the old big bear is in backup/caoren_pet/white_bear_big).
// During Great Wall of Fan Castle this bear is the one that blocks (rears up = frame 2).
class WhiteBearCompanion extends PupCompanion {
  constructor(owner, def) {
    super(owner, def);
    this.pup = 'white_bear'; this.companionId = 'whitebear'; this.yipText = 'ROAR!'; this.yipCd = 3;
  }
  update(dt, world) {
    const d = this.def; d.yipCd = d.roarCd; d.yipR = d.roarR; d.yipStun = d.roarStun;
    this._w = world;
    super.update(dt, world);
  }
  frame() {
    const o = this.owner, w = this._w;
    if (this.state === 'ko') return 4;
    if (o && w && w.time - (o._crBearHit ?? -9) < 0.45) return 3;   // rears up to block
    if (this.state === 'bite') return 3;
    if (this.moving) return 1 + (Math.floor(this.walkT * 9) % 2);
    return 0;
  }
}
COMPANION_KINDS.whitebear = (owner, def) => new WhiteBearCompanion(owner, def);
const bearOf = (w, p) => (w.effects || []).find((e) => e.isCompanion && e.companionId === 'whitebear' && e.owner === p && !e.dead && !(e.leaving > 0) && e.state !== 'ko');

const TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important); }
const AEGIS = {
  a: { main: '#3ae88a', core: '#f0fff8', alt: '#a8ffd0' },
  b: { main: '#c8d8ff', core: '#ffffff', alt: '#8ab0ff' },
  c: { main: '#ffa030', core: '#fff8e0', alt: '#ffd860' },
};
const LINK = { main: '#3ae88a', core: '#ffffff', alt: '#ffd23a' };

export const ABILITIES_CAOREN = {
  caoren_skill: { cast(world, p) {
    const b = S(p).skill, style = b.style || 'a', F = AEGIS[style] || AEGIS.a;
    p.poseF = 2; p.poseT = 0.4;
    floatLabel(world, p, 'JADE AEGIS', F.alt); shout(p, 'aegis', 0.8, 1.4, true);
    world.fx.ring(p.x, p.y, 20, b.r, F.main, 0.5, 10); world.fx.flashScreen(F.main, 0.12, 0.15);
    sfx(world, 'buff', p.x, { vol: 0.7, pitch: 0.9 });
    const run = { allies: 0, healed: 0 };
    for (const a of alliesOf(world)) {
      if (Math.hypot(a.x - p.x, a.y - p.y) > b.r) continue;
      run.allies++;
      a._crWardUntil = world.time + b.dur; a._crMres = b.mres;
      spawnEffect(world, { x: a.x, y: a.y, life: b.dur, data: { acc: 0 }, update(e, w, dt) {
        if (gone(a) || !(a._crWardUntil > w.time)) { e.t = e.life; return; }
        e.x = a.x; e.y = a.y; e.data.acc += dt;
        while (e.data.acc >= b.every) { e.data.acc -= b.every; run.healed += heal(w, a, a.maxHp * b.regen, p) || 0; }
      }, ground(e, ctx) {
        const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(a.x, a.y + 2); ctx.scale(1, SQ);
        glow(ctx, 0, 0, 90, F.main, 0.6 * k);
        ctx.strokeStyle = rgba(F.alt, 0.9 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 50, 0, TAU); ctx.stroke();
        ctx.restore();
      }, top(e, ctx) {
        const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2), h = a.height || 100, cy = a.y - h * 0.5, t = e.t;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        // a glowing dome over the ally
        const g = ctx.createRadialGradient(a.x, cy, h * 0.2, a.x, cy, h * 0.75);
        g.addColorStop(0, rgba(F.main, 0)); g.addColorStop(0.75, rgba(F.main, 0.18 * k)); g.addColorStop(1, rgba(F.alt, 0.45 * k));
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(a.x, cy, h * 0.6, h * 0.75, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = rgba(F.core, (0.55 + 0.25 * Math.sin(t * 6)) * k); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(a.x, cy, h * 0.6, h * 0.75, 0, 0, TAU); ctx.stroke();
        if (style === 'b') {   // the silver crescent halo
          ctx.strokeStyle = rgba(F.core, 0.95 * k); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(a.x, a.y - h * 1.05, 18, 0.6, Math.PI * 1.6); ctx.stroke();
          glow(ctx, a.x, a.y - h * 1.05, 34, F.main, 0.7 * k);
        }
        for (let i = 0; i < 7; i++) {   // rising motes: jade leaves / moon motes / embers
          const q = (t * 0.7 + i / 7) % 1, x = a.x + Math.sin(i * 2.3 + t * 2) * h * 0.45, y = a.y - q * h * 1.25;
          glow(ctx, x, y, (style === 'c' ? 6 : 8) * (1 - q) + 3, i % 2 ? F.alt : F.main, Math.sin(q * Math.PI) * k);
          if (style === 'a') { ctx.fillStyle = rgba(F.main, 0.9 * Math.sin(q * Math.PI) * k); ctx.beginPath(); ctx.ellipse(x, y, 6, 3, t * 2 + i, 0, TAU); ctx.fill(); }
        }
        if (style === 'c') {   // a veil of glowing feathers around the dome
          for (let i = 0; i < 8; i++) { const q = i * TAU / 8 + t * 0.8, x = a.x + Math.cos(q) * h * 0.6, y = cy + Math.sin(q) * h * 0.75;
            ctx.strokeStyle = rgba(F.alt, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(q + 1.3) * 16, y + Math.sin(q + 1.3) * 16); ctx.stroke(); }
        }
        ctx.restore();
      }, lights(e, L) { L.add(a.x, a.y - 50, 170, { color: F.main, intensity: 0.4, glow: 0.3 }); } });
    }
    return run;
  } },

  caoren_ult: { cast(world, p) {
    const b = S(p).ult, h = p.height || 100;
    p.casting = Math.max(p.casting || 0, 0.35); p.poseF = 2; p.poseT = 0.6;
    floatLabel(world, p, 'GREAT WALL OF FAN CASTLE', LINK.alt); shout(p, 'wall', 1, 2, true);
    world.fx.ring(p.x, p.y, 20, b.r, LINK.main, 0.6, 10); world.shake(5, 0.2);
    sfx(world, 'shield', p.x, { vol: 0.8, pitch: 0.6 }); sfx(world, 'buff', p.x, { vol: 0.6, pitch: 0.7 });
    const run = { taken: 0, bearBlocks: 0, healed: 0 };
    p._crGuardUntil = world.time + b.dur; p._crGuardR = b.r; p._crBear = b.bear; p._crRun = run; p._crBearHit = -9;
    return spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, run, data: { acc: 0, linked: [] }, update(e, w, dt) {
      if (gone(p) || !(p._crGuardUntil > w.time)) { e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      const linked = alliesOf(w).filter((a) => a !== p && Math.hypot(a.x - p.x, a.y - p.y) <= b.r);
      for (const a of alliesOf(w)) a._crLinkTo = linked.includes(a) ? p : (a._crLinkTo === p ? null : a._crLinkTo);
      e.data.linked = linked; e.data.acc += dt;
      while (e.data.acc >= b.every) { e.data.acc -= b.every; for (const a of [p, ...linked]) run.healed += heal(w, a, a.maxHp * b.regen, p) || 0; }
    }, end(e, w) { for (const a of alliesOf(w)) if (a._crLinkTo === p) a._crLinkTo = null; },
    ground(e, ctx, w) {
      const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(p.x, p.y); ctx.scale(1, SQ);
      const g = ctx.createRadialGradient(0, 0, b.r * 0.2, 0, 0, b.r);
      g.addColorStop(0, rgba(LINK.main, 0.25 * k)); g.addColorStop(1, rgba(LINK.main, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(LINK.alt, 0.8 * k); ctx.lineWidth = 4; ctx.setLineDash([20, 12]); ctx.lineDashOffset = -e.t * 30;
      ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
      // the big white bear guarding him (rears up for a moment when it blocks) - only when his pet bear is not out (then it blocks itself)
      if (w && bearOf(w, p)) return;
      const up = w && w.time - p._crBearHit < 0.45;   // _crBearHit = world time of its last block (combat.js)
      const bx = p.x - (p.facing || 1) * h * 0.55, by = p.y + 4;
      ctx.save(); ctx.globalAlpha = k;
      drawSprite(ctx, `pets/white_bear_${up ? 3 : 1 + Math.floor(e.t * 3) % 2}`, bx, by, { h: h * 0.6, flip: (p.facing || 1) < 0 });
      ctx.restore();
    }, top(e, ctx) {
      // glowing jade-gold chains from every guarded ally to him
      const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 2), t = e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (const a of e.data.linked) {
        const ax = a.x, ay = a.y - (a.height || 100) * 0.5, px = p.x, py = p.y - h * 0.5;
        ctx.strokeStyle = rgba(LINK.main, 0.45 * k); ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(px, py); ctx.stroke();
        ctx.strokeStyle = rgba(LINK.alt, 0.9 * k); ctx.lineWidth = 2.5; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -t * 60; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(px, py); ctx.stroke(); ctx.setLineDash([]);
        glow(ctx, ax, ay, 26, LINK.main, 0.6 * k);
      }
      glow(ctx, p.x, p.y - h * 0.5, h * 0.9, LINK.main, (0.35 + 0.15 * Math.sin(t * 6)) * k);
      ctx.restore();
    }, lights(e, L) { L.add(p.x, p.y - 50, b.r * 1.3, { color: LINK.main, intensity: 0.45, glow: 0.35 }); } });
  } },
};
