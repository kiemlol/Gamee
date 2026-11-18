// Mission-mode monsters: Gem Snatcher (Gem Grab thief), Cart Wrecker (Lantern Escort brute), Mimic (Treasure Dig
// mini-boss) and the Gloom Warden (Closing Dark mini-boss). Registered at run time into data/enemies.js ALL_ENEMIES
// (never ENEMIES, so biome pools / the Codex stay untouched) and their AIs into enemy_ai.js AI, the first time a mode
// room starts. Art: assets/img/enemies/<id>_0..3 (Codex sheets); missing art falls back to a stand-in monster.
import { ALL_ENEMIES } from '../../data/enemies.js';
import { AI, meleeSwing, approach, charge, slam, sfx } from '../enemy_ai.js';
import { assets } from '../../core/assets.js';
import { rng, clamp } from '../../core/math.js';
import { glow } from '../../core/render.js';
import { edgePoint, iconGem, TAU } from './common.js';

export const MODE_MONSTERS = {
  gem_snatcher: {
    id: 'gem_snatcher', name: 'Gem Snatcher', biome: 'mode', hp: 34, speed: 235, dmg: 6, r: 20, height: 98,
    ai: 'gemthief', windup: 0.35, range: 66, arc: 110, cooldown: 1.2, carryMax: 3, blood: '#6aa832', death: 'goo',
    fallback: 'enemies/goblin_grunt', tint: '#7a3ad0',
  },
  cart_wrecker: {
    id: 'cart_wrecker', name: 'Cart Wrecker', biome: 'mode', hp: 440, speed: 98, dmg: 20, swingDmg: 16, chargeDmg: 18,
    r: 46, height: 188, ai: 'wrecker', elite: true, slamR: 175, slamTime: 0.95, range: 125, arc: 110, windup: 0.6,
    cooldown: 1.7, cartMul: 2.0, mass: 7, knockResist: 0.8, ccResist: 0.45, blood: '#6a7a8a', death: 'rock',
    fallback: 'enemies/goblin_brute', tint: '#5a7aa8',
  },
  mimic: {
    id: 'mimic', name: 'Mimic', biome: 'mode', hp: 900, speed: 150, dmg: 18, swingDmg: 20, lungeDmg: 16, r: 42, height: 150,
    ai: 'mimic', elite: true, range: 112, arc: 120, windup: 0.5, cooldown: 1.4, mass: 6, knockResist: 0.7, ccResist: 0.4,
    blood: '#e0b040', death: 'goo', fallback: 'props/chest_closed', glow: '#ffd23f', glowR: 150,
  },
  gloom_warden: {
    id: 'gloom_warden', name: 'Gloom Warden', subtitle: 'Jailer of the Closing Dark', biome: 'mode', hp: 2600, speed: 118,
    dmg: 22, swingDmg: 20, slamDmg: 24, chainDmg: 16, r: 50, height: 280, ai: 'warden', elite: true, range: 168, arc: 140,
    windup: 0.6, cooldown: 1.6, mass: 12, knockResist: 0.92, ccResist: 0.6, blood: '#6b3ab0', death: 'smoke',
    glow: '#9b6bff', glowR: 220, fallback: 'enemies/nightmare_reaper', tint: '#2a0a4a',
  },
};

/** Register the defs (with art fallbacks) + AIs. Cheap; called by every mode room (art may load later). */
export function registerMonsters() {
  for (const id in MODE_MONSTERS) {
    const src = MODE_MONSTERS[id];
    const d = Object.assign({}, src, { boss: false, elite: !!src.elite });
    d.sprite = 'enemies/' + id;
    if (!assets.has(d.sprite + '_0') && src.fallback) {
      d.sprite = src.fallback;
      if (!assets.has(src.fallback + '_0')) d.static = true;   // single-image stand-in (e.g. the chest prop)
      d.standIn = true;
    }
    ALL_ENEMIES[id] = d;
  }
  Object.assign(AI, MODE_AI);
}

const scaleOf = (e) => (e.drawH / (e.def.height || 100));

// ==================================================================== Gem Snatcher (Gem Grab)
// seeks loose gems (or the mine's fresh ones), carries up to 3, then sprints to the nearest edge and escapes through a
// portal with them. With nothing loose it mugs a hero carrying gems (a hit steals one). Killing it drops its haul.
function thiefThink(w, e, dt, t, sm) {
  const obj = w.objective, m = e.mem;
  m.carry = m.carry || 0;
  const api = obj && obj.looseGems ? obj : null;
  if (!api) { chase(w, e, t, dt, sm); return; }
  m.fleeT = (m.fleeT || 0) - dt;
  const gems = api.looseGems();
  const flee = m.carry >= (e.def.carryMax || 3) || (m.carry > 0 && (!gems.some((g) => !g.claim || g.claim === e) || m.fleeT > 0));
  if (flee) {
    if (!m.exit) { m.exit = edgePoint(w, e.x, e.y, 30); m.fleeT = 6; }
    const d = e.steerTo(w, m.exit.x, m.exit.y, e.speed * 1.08 * sm, dt, 0);
    if (d < 46) {
      api.thiefEscaped(e, m.carry);
      m.carry = 0; e.escaped = true;
      w.fx.portal(e.x, e.y, 0.5, { size: 0.8, color: '#9b6bff' });
      w.particles.burst('shadow', e.x, e.y - 40, 12, { r: 30 });
      e.cancelTels(); e._killed = true; e.dead = true;   // gone (no death burst, no kill credit)
    }
    return;
  }
  m.exit = null;
  // nearest unclaimed loose gem
  let best = null, bd = Infinity;
  for (const g of gems) {
    if (g.claim && g.claim !== e && !g.claim.dead && !g.claim._killed) continue;
    const d = (g.x - e.x) ** 2 + (g.y - e.y) ** 2;
    if (d < bd) { bd = d; best = g; }
  }
  if (best) {
    best.claim = e;
    const d = e.steerTo(w, best.x, best.y, e.speed * sm, dt, 0);
    if (d < 36 && api.takeGem(best, e)) { m.carry++; w.fx.number(e.x, e.y - e.drawH - 10, 0, { text: 'SNATCHED!', color: '#d0a0ff' }); }
    return;
  }
  // mug a gem carrier
  const carrier = api.richestNear ? api.richestNear(e.x, e.y, 900) : null;
  const tg = carrier || t;
  if (!tg) return;
  const d = e.distTo(tg);
  if (e.cd <= 0 && d < (e.def.range || 66) + (tg.r || 20)) {
    meleeSwing(w, e, tg, { kind: 'phys', color: '#d0a0ff', step: 18, onHit(w2, en, hit) {
      for (const h of hit || []) if (h && h.kind === 'player' && api.stealFrom && api.stealFrom(h, en)) { en.mem.carry++; break; }
    } });
    return;
  }
  approach(w, e, tg, dt, sm, (e.def.range || 66) * 0.7);
}
function chase(w, e, t, dt, sm) {
  if (!t) return;
  const reach = (e.def.range || 70) * scaleOf(e), d = e.distTo(t);
  if (e.cd <= 0 && d < reach + (t.r || 20)) { meleeSwing(w, e, t); return; }
  approach(w, e, t, dt, sm, reach * 0.75);
}

// ==================================================================== Cart Wrecker (Lantern Escort)
// always walks at the cart (the mode taunts it), slams heroes in its way, charges the cart from afar and hits it for
// x cartMul damage (the mode books cart hits through common.strikesOn).
function wreckerThink(w, e, dt, t, sm) {
  const def = e.def, obj = w.objective, cart = obj && obj.cart && !obj.cart.broken ? obj.cart : null;
  if (cart) { e.taunt = { by: cart, t: 2 }; t = cart; }
  if (!t) return;
  const d = e.distTo(t);
  let heroClose = false;
  for (const p of w.players) if (!p.downed && !p.dead && (p.x - e.x) ** 2 + (p.y - e.y) ** 2 < (def.slamR * 0.85) ** 2) { heroClose = true; break; }
  if (e.cd2 <= 0 && heroClose) { e.cd2 = 5.5; slam(w, e, { r: def.slamR, time: def.slamTime, dmg: def.dmg, color: '#a8c0e0' }); return; }
  if (e.cd3 <= 0 && d > 280 && d < 760) {
    e.cd3 = 7.5;
    charge(w, e, t, { dmg: def.chargeDmg, speed: 720, dist: Math.max(120, d - (t.r || 40) - e.r), time: 0.85, width: e.r * 2 + 30, recover: 0.8, color: '#a8c0e0' });
    return;
  }
  if (e.cd <= 0 && d < def.range * scaleOf(e) + (t.r || 30)) {
    meleeSwing(w, e, t, { dmg: def.swingDmg, kb: 160, step: 16, sfx: 'hit_heavy', vol: 0.45, pitch: 0.65, color: '#d0e0ff', recover: 0.55 });
    return;
  }
  approach(w, e, t, dt, sm, def.range * 0.7);
}

// ==================================================================== Mimic (Treasure Dig)
// hops at the party: CHOMP (big cone), TONGUE LUNGE (line dash), COIN SPIT (3 gold coins fan). Below 50 % it gets
// greedy and faster. Drops gold sparkles + heal motes on death (the mode adds those).
function mimicThink(w, e, dt, t, sm) {
  const def = e.def, m = e.mem;
  if (!t) return;
  if (!m.p2 && e.hp < e.maxHp * 0.5) {
    m.p2 = true; e.phase = 2; e.speed *= 1.2; e.atkSpeed *= 1.15;
    w.fx.number(e.x, e.y - e.drawH - 20, 0, { text: 'GREEDY!', color: '#ffd23f' });
    sfx(w, 'boss_roar', e.x, { vol: 0.5, pitch: 1.6 });
  }
  const d = e.distTo(t);
  if (e.cd3 <= 0 && d > 170 && d < 560) {
    e.cd3 = m.p2 ? 3.8 : 5.2;
    charge(w, e, t, { dmg: def.lungeDmg, speed: 1150, dist: Math.min(520, d + 60), time: 0.6, width: e.r * 2 + 20, recover: 0.5, color: '#ff6a8a' });
    return;
  }
  if (e.cd2 <= 0 && d < 640 && d > 120) {
    e.cd2 = m.p2 ? 4.5 : 6.5;
    const a0 = e.angleTo(t);
    e.faceTo(t);
    e.startAction({ windup: 0.5, pose: 2, light: '#ffd23f', active: 0.12, recover: 0.4,
      strike(w2, en) {
        const n = en.mem.p2 ? 5 : 3;
        for (let i = 0; i < n; i++) {
          const a = a0 + (i - (n - 1) / 2) * 0.22;
          w2.spawnProjectile({ x: en.x + en.facing * 20, y: en.y, angle: a, speed: 560, dmg: en.dmg(9), team: 'enemy', source: en,
            draw: 'orb', color: '#ffd23f', glow: 90, life: 1.6, radius: 13, z: en.drawH * 0.45, kind: 'phys', size: 0.9 });
        }
        w2.particles.burst('spark', en.x + en.facing * 24, en.chestY(), 10, { colors: ['#ffd23f', '#fff6b0'] });
        sfx(w2, 'pickup', en.x, { vol: 0.6, pitch: 0.7 });
      } });
    return;
  }
  if (e.cd <= 0 && d < def.range * scaleOf(e) + (t.r || 20)) {
    meleeSwing(w, e, t, { dmg: def.swingDmg, kb: 140, step: 22, sfx: 'hit_heavy', vol: 0.5, pitch: 1.1, color: '#ffe0a0', recover: 0.45, arc: 130 });
    return;
  }
  approach(w, e, t, dt, sm, def.range * 0.7);
  e.z = e.moving ? Math.abs(Math.sin(e.age * 7)) * 18 : 0;   // hop
}

// ==================================================================== Gloom Warden (Closing Dark)
// hook sweep (wide cone), LANTERN SLAM (circle; the mode shrinks the light circle a little), CHAIN RUSH (line dash),
// calls shadow wisps; phase 2 at 50 %: faster, two slams in a row.
function wardenThink(w, e, dt, t, sm) {
  const def = e.def, m = e.mem;
  if (!t) return;
  e.phase = e.phase || 1;
  if (!m.p2 && e.hp < e.maxHp * 0.5) {
    m.p2 = true; e.phase = 2; e.speed *= 1.15; e.atkSpeed *= 1.18;
    w.events.emit('bossPhase', { boss: e, phase: 2 });
    w.fx.ring(e.x, e.y, 30, 380, '#9b6bff', 0.7, 14);
    sfx(w, 'boss_roar', e.x, { vol: 0.8, pitch: 0.8 });
    summonWisps(w, e, 3);
  }
  m.wispT = (m.wispT == null ? 6 : m.wispT) - dt;
  if (m.wispT <= 0) { m.wispT = m.p2 ? 9 : 12; summonWisps(w, e, w.players.length <= 1 ? 1 : 2); }
  const d = e.distTo(t);
  if (e.cd2 <= 0 && d < 330) {
    e.cd2 = m.p2 ? 5 : 6.5;
    slam(w, e, { r: 240, time: 0.9, dmg: def.slamDmg, color: '#b08aff', after(w2, en) {
      if (w2.objective && w2.objective.snuff) w2.objective.snuff(en);
      if (en.mem.p2 && !en.mem.double) { en.mem.double = true; en.cd2 = 0.6; } else en.mem.double = false;
    } });
    return;
  }
  if (e.cd3 <= 0 && d > 260 && d < 720) {
    e.cd3 = m.p2 ? 5 : 7;
    charge(w, e, t, { dmg: def.chainDmg, speed: 980, dist: Math.min(680, d + 40), time: 0.75, width: e.r * 2 + 26, recover: 0.6, color: '#9b6bff', slash: true });
    return;
  }
  if (e.cd <= 0 && d < def.range * scaleOf(e) + (t.r || 20)) {
    meleeSwing(w, e, t, { dmg: def.swingDmg, kb: 150, step: 14, sfx: 'slash', vol: 0.5, pitch: 0.6, color: '#c8a8ff', recover: 0.5, arc: def.arc, kind: 'dark' });
    return;
  }
  approach(w, e, t, dt, sm, def.range * 0.7);
}
function summonWisps(w, e, n) {
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, TAU), r = rng.range(120, 200);
    const b = w.arena.bounds;
    const x = clamp(e.x + Math.cos(a) * r, b.x + 60, b.x + b.w - 60), y = clamp(e.y + Math.sin(a) * r * 0.7, b.y + 50, b.y + b.h - 50);
    w.spawnEnemy('shadow_wisp', x, y, { delay: 0.5 + i * 0.15 });
  }
  sfx(w, 'portal', e.x, { vol: 0.5, pitch: 0.7 });
}

const MODE_AI = {
  gemthief: {
    think: thiefThink,
    onDie(w, e) {
      const n = e.mem.carry || 0;
      if (n > 0 && !e.escaped && w.objective && w.objective.dropGems) w.objective.dropGems(e.x, e.y, n, true);
      e.mem.carry = 0;
    },
    top(ctx, w, e) {   // the haul bobs over its head
      const n = e.mem.carry || 0;
      for (let i = 0; i < n; i++) iconGem(ctx, e.x - (n - 1) * 11 + i * 22, e.y - e.drawH - 30 + Math.sin(e.age * 6 + i) * 3, 10, '#d08aff');
    },
  },
  wrecker: { think: wreckerThink },
  mimic: {
    think: mimicThink,
    top(ctx, w, e) { if (!e._killed && e.state !== 'spawn') glow(ctx, e.x, e.y - e.drawH * 0.45 - e.z, 60, '#ffd23f', 0.18); },
  },
  warden: {
    think: wardenThink,
    top(ctx, w, e) {
      if (e._killed || e.state === 'spawn') return;
      const lx = e.x + e.facing * e.drawH * 0.3, ly = e.y - e.drawH * 0.42;
      glow(ctx, lx, ly, 70 + 10 * Math.sin(e.age * 7), '#7a3aff', 0.5);
      glow(ctx, lx, ly, 26, '#1a0030', 0.7);
    },
  },
};
