// CAMP NPC HEROES (MyTeam Warlords 2026-10-29): the camp's townsfolk who also fight.
//   BRUNO (bruno, class merchant; NPCTOWN Tea Peddler). User kit: "Bruno ให้เป็นอาชีพ พ่อค้า มีสกิล ปาด้วยค้อน stun 3 วิ อัลติ บัฟเพิ่มพลังป้องกัน
//   กายภาพและเวท+25% heal 1 ทุกๆ 2 วิ นาน 10 วิ มีสัตว์เลี้ยงเป็น แมวส้มน่ารัก คอยช่วยโจมตี".
//     bruno_skill  Hammer Toss   a spinning hammer at the nearest foe (<= range): dmg + STUN `stun` s
//     bruno_ult    Tea Guard     for `dur` s: +`def` physical AND magic defence (combat.js _brDef) and heals `heal` x max HP every `every` s
//     pet          Marmalade     an orange tabby cat (COMPANION_KINDS.tabbycat, art pets/br_cat_0..4) that pounces on foes near him
//   MISA (misa, class spearman; NPCTOWN Night Blade Lancer). User kit: "Misa ให้เป็น อาชีพ ทวน มีสกิล แทงไปที่เป้าหมาย 3 ครั้ง ติดเลือดไหลรุนแรง
//   อัลติ หายตัวได้ เพิ่มพลังโจมตีกายภาพและความเร็วในการโจมตี 25%".
//     misa_skill   Triple Thrust  three fast thrusts at the nearest foe (<= reach): dmg each, BLEED raised to level `bleedLv` (heavy)
//     misa_ult     Night Veil     for `dur` s: VANISHES (the stealth rule of Wei Yan's Shadow Raid: _wyHide / vanishT / untargetable),
//                                 +`atk` physical damage (combat.js _msAtk) and +`aspd` attack speed
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, heal } from './combat.js';
import { addEffect, effectLvl } from './effects.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx, HeroProjectile } from './abilities_fx.js';
import { COMPANION_KINDS } from './companion.js';
import { PupCompanion } from './abilities_merchant_job.js';

const TAU = Math.PI * 2;
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function nearest(world, p, r) {
  let best = null, bd = r * r;
  for (const e of targetsFor(world, p.team || 'player')) { if (!live(e)) continue; const d = (e.x - p.x) ** 2 + ((e.y - p.y) * 1.4) ** 2; if (d < bd) { bd = d; best = e; } }
  return best;
}
function buff(p, key, v, t) { const B = p.buffs && p.buffs[key]; if (!B) return; B.v = Math.max(B.t > 0 ? B.v : 0, v); B.t = Math.max(B.t, t); }

// ---------------------------------------------------------------- Marmalade, Bruno's orange tabby (the kit passive = the pet)
class TabbyCompanion extends PupCompanion {
  constructor(owner, def) { super(owner, def); this.pup = 'br_cat'; this.companionId = 'tabbycat'; this.yipText = 'MEOW!'; this.yipCd = 4; }
}
COMPANION_KINDS.tabbycat = (owner, def) => new TabbyCompanion(owner, def);

const TEA = { c: '#6adf8a', c2: '#e8ffd0', gold: '#ffd86a' };
const NIGHT = { c: '#7a5aff', c2: '#d8c8ff', red: '#ff4a5a' };

export const ABILITIES_CAMPNPC = {
  bruno_skill: { cast(world, p, aim) {
    const b = S(p).skill, t = nearest(world, p, b.range);
    p.poseF = 3; p.poseT = 0.35;
    const a = t ? Math.atan2(t.y - p.y, t.x - p.x) : (aim && Number.isFinite(aim.angle) ? aim.angle : (p.facing < 0 ? Math.PI : 0));
    p.facing = Math.cos(a) >= 0 ? 1 : -1;
    floatLabel(world, p, 'HAMMER TOSS', TEA.gold); shout(p, 'hammer', 0.8, 1.4);
    sfx(world, 'whoosh', p.x, { pitch: 0.9, vol: 0.5 });
    world.add(new HeroProjectile({ x: p.x + p.facing * 30, y: p.y, z: 50, angle: a, team: p.team || 'player', source: p, style: 'bullet',
      speed: b.speed, dmg: b.dmg, color: '#b07a3a', core: TEA.gold, glow: 70, life: (b.range + 60) / b.speed, radius: 16, kind: 'phys', knockback: 30, size: 1.4,
      hitOpts: { stun: b.stun },
      onHit(w, h, q) {
        if (h.status) h.status.stun = Math.max(h.status.stun || 0, b.stun);
        impactFx(w, q.x, q.y - q.z, TEA.gold, 1.2); w.fx.ring(q.x, q.y, 8, 70, TEA.gold, 0.3, 6);
        w.particles.burst('spark', q.x, q.y - q.z, 16, { colors: [TEA.gold, '#ffffff'], speed: 1.6 });
        floatLabel(w, h, 'STUN!', TEA.gold); sfx(w, 'hit_heavy', q.x, { pitch: 1.3, vol: 0.5 });
      } }));
  } },

  bruno_ult: { cast(world, p) {
    const b = S(p).ult;
    p._brDefUntil = world.time + b.dur; p._brDef = b.def;
    floatLabel(world, p, `TEA GUARD  DEF +${Math.round(b.def * 100)}%`, TEA.c2); shout(p, 'tea', 1, 1.6, true);
    world.fx.ring(p.x, p.y, 20, 150, TEA.c, 0.5, 10); sfx(world, 'shield', p.x, { vol: 0.6, pitch: 1.1 });
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, data: { tick: b.every }, update(e, w, dt) {
      if (gone(p)) { e.t = e.life; return; }
      e.x = p.x; e.y = p.y; e.data.tick -= dt;
      if (e.data.tick <= 0) { e.data.tick += b.every; heal(w, p, Math.max(1, Math.round(p.maxHp * b.heal)), p); }
    }, top(e, ctx) {
      const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 3), h = p.height || 100, cy = p.y - h * 0.5;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, cy, h * 0.75, TEA.c, 0.3 * k);
      ctx.strokeStyle = rgba(TEA.gold, 0.7 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(p.x, cy, h * 0.5, h * 0.62, 0, 0, TAU); ctx.stroke();
      for (let i = 0; i < 4; i++) { const q = (e.t * 0.6 + i / 4) % 1; glow(ctx, p.x + Math.sin(i * 1.9 + e.t * 2) * 26, cy + 30 - q * 70, 6, TEA.c2, 0.6 * Math.sin(q * Math.PI) * k); }
      ctx.restore();
    } });
  } },

  misa_skill: { cast(world, p) {
    const b = S(p).skill, t = nearest(world, p, b.reach);
    if (!t) { floatLabel(world, p, 'NO TARGET', '#c8c8c8'); return; }
    p.facing = t.x >= p.x ? 1 : -1; p.poseF = 3; p.poseT = 0.5;
    floatLabel(world, p, 'TRIPLE THRUST', NIGHT.red); shout(p, 'thrust', 0.8, 1.4);
    for (let i = 0; i < 3; i++) spawnEffect(world, { x: t.x, y: t.y, life: 0.01 + i * b.gap, end(e, w) {
      if (!live(t) || gone(p)) return;
      dealDamage(w, t, b.dmg, { source: p, kind: 'phys', knockback: i === 2 ? 30 : 6, color: NIGHT.red });
      while (effectLvl(t, 'bleed') < b.bleedLv) if (!addEffect(t, 'bleed', p)) break;
      impactFx(w, t.x, t.y - (t.height || 80) * 0.5, NIGHT.red, 0.9); sfx(w, 'hit', t.x, { pitch: 1.4 + i * 0.1, vol: 0.4 });
      w.particles.burst('spark', t.x, t.y - (t.height || 80) * 0.5, 10, { colors: [NIGHT.red, '#ffffff'], speed: 1.4 });
    } });
  } },

  misa_ult: { cast(world, p) {
    const b = S(p).ult;
    p._msAtkUntil = world.time + b.dur; p._msAtk = b.atk;
    buff(p, 'aspd', b.aspd, b.dur);
    // vanish (stealth rule, memory feedback-stealth-rule): the same flags as Wei Yan's Shadow Raid
    p._wyHide = true; p.vanishT = b.dur; p.untargetable = true;
    const reveal = (w, quiet) => { if (!p._wyHide) return; p._wyHide = false; p.vanishT = 0; p.untargetable = false; if (!quiet) { floatLabel(w, p, 'REVEALED!', NIGHT.c2); w.particles.burst('smoke', p.x, p.y - 40, 8, { r: 30 }); } };
    p._wyReveal = (w) => reveal(w);
    for (const e of world.enemies) if (e.target === p) { e.target = null; e.retarget = 0; }
    floatLabel(world, p, 'NIGHT VEIL', NIGHT.c2); shout(p, 'veil', 1, 1.5, true);
    world.particles.burst('smoke', p.x, p.y - 30, 10, { r: 34 }); world.fx.ring(p.x, p.y, 10, 130, NIGHT.c, 0.3, 6);
    sfx(world, 'dash', p.x, { vol: 0.6, pitch: 0.7 });
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, data: { after: 0 }, update(e, w, dt) {
      if (gone(p)) { reveal(w, true); e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      if (p._wyHide) { p.vanishT = Math.max(0.0001, b.dur - e.t); p.untargetable = true; }
      e.data.after -= dt;
      if (p._wyHide && p.moving && e.data.after <= 0) { e.data.after = 0.12; w.fx.afterimage(`${p.hero.sprite}_1`, p.x, p.y, { h: p.height, flip: p.facing < 0, color: NIGHT.c2, dur: 0.28, alpha: 0.12 }); }
    }, end(e, w) { reveal(w, true); }, top(e, ctx) {
      const k = Math.min(1, e.t * 4) * Math.min(1, (b.dur - e.t) * 3), cy = p.y - (p.height || 100) * 0.5;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, cy, 50, p._wyHide ? NIGHT.c : NIGHT.red, 0.18 * k);
      if (p._wyHide) for (let i = 0; i < 5; i++) { const q = (e.t * 0.7 + i / 5) % 1; glow(ctx, p.x + Math.sin(i * 2.3 + e.t * 2) * 22, cy + 30 - q * 70, 5, NIGHT.c2, 0.5 * Math.sin(q * Math.PI) * k); }
      ctx.restore();
    } });
  } },
};
