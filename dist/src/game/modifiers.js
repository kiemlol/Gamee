// Run modifiers: blessings (GDD §5), curses (§6), Shrine bonuses (§9) and difficulty (§7), owned by the Run agent.
// createMods(run, world?) -> API used by combat.js / player.js / altar.js / sanity.js / enemy.js / objectives.js:
//   stat(player, name, base)  enemyStat(enemy, name, base)  outgoing/incoming(source, target, amount, opts)
//   onHit(world, source, target, amount, opts)  onKill(world, enemy, killer)  onRoomStart(world)  update(world, dt)  has(id)
// Difficulty HP/damage multipliers are applied by enemy.js itself (DIFFICULTY table); `mods.difficulty` exposes the row.
// Reactions: Chain Spark (world.fx.lightning), Ember Touch (burn), Frost Bite (chill), Vampiric Glow (leech),
// Kaboom! (chained corpse explosions), Soul Harvest (heal motes), Guardian Orbs (orbiting light orbs).
// V2 (Rules agent): day / night phase effects read from world.daynight (GDD_V2 §3) — Sunlit (+5 % hero speed by day),
// Dusk (+10 % monster speed, feathers x1.1), Night / Eclipse (+15 % monster damage), Blood Moon (+25 % monster HP
// (bosses half), +20 % damage, +10 % speed, feathers x2) — monster speed follows phase changes live.
// V3: the old profile-level perk (+1 %/level for P1) is gone — hero stats (stats.js) replace it. Monster HP scales
// mildly with the party's average hero level: x (1 + V3.lvlHp * (L - 1)) (mods.partyLevel()).
import { BLESSINGS } from '../data/blessings.js';
import { CURSES } from '../data/curses.js';
import { graceValue } from './shrine.js';
import { DIFFICULTY, DAYNIGHT, V3, PARTY_SCALE } from '../data/config.js';
import { partyLevel } from './stats.js';
import { dealDamage, hitCircle, heal, applyStatus } from './combat.js';
import { spawnEffect } from './entity.js';
import { spawnHealMote } from './pickups.js';
import { rng } from '../core/math.js';
import { glow } from '../core/render.js';

const TAU = Math.PI * 2;
const ORB = { radius: 70, size: 13, speed: 2.7, height: 38, hitCd: 0.45, knock: 50 };
const CHAIN = { range: 300, cd: 0.12, color: '#9fe8ff' };

/** Shrine levels for this run (snapshot taken at newRun, falls back to the live save). */
function graceOf(run, world) {
  return (run && run.grace) || (world && world.game && world.game.save && world.game.save.grace) || {};
}

export function createMods(run, world = null) {
  const B = (run && run.blessings) || {};
  const C = (run && run.curses) || {};
  const grace = graceOf(run, world);
  const diff = DIFFICULTY[(run && run.difficulty) || 'normal'] || DIFFICULTY.normal;
  // solo assist: a lone hero soaks every monster's attention, so it takes 30 % less damage
  const party = (run && run.players && run.players.length) || 3;
  const soloTaken = party === 1 ? 0.7 : 1;
  // elites (not bosses, which scale via BOSS_HP_MULT) are tuned for 3 heroes: thin them out for small parties
  // V4.3: ... and thicken them for 5+ heroes (PARTY_SCALE.eliteHpPer per hero past 4)
  const eliteHp = party === 1 ? 0.6 : party === 2 ? 0.82 : party > 4 ? 1 + PARTY_SCALE.eliteHpPer * (party - 4) : 1;
  const eliteDmg = party === 1 ? 0.8 : 1;
  const b = (id) => B[id] || 0;
  const c = (id) => C[id] || 0;
  const g = (id) => graceValue(id, grace[id]);   // Shrine: per-level gains get softer on later pages (game/shrine.js)
  // The Shrine is the player's camp: Bot Battle / PVP RED heroes (bot_battle.js markRed: team / _side 'red', incl. their
  // projectiles + summons via owner) never get it - before this fix they mirrored every Shrine bonus, cancelling it out.
  const redSide = (e) => !!e && (e._side === 'red' || e.team === 'red' || (!!e.owner && (e.owner._side === 'red' || e.owner.team === 'red')));
  const gp = (ent, id) => (redSide(ent) ? 0 : g(id));
  const bv = (id, k) => b(id) * ((BLESSINGS[id] && BLESSINGS[id].v[k]) || 0);
  const cv = (id, k) => c(id) * ((CURSES[id] && CURSES[id].v[k]) || 0);

  // V2 profile level (display only since V3 — no perk); V3 party hero level drives monster scaling
  const level = Math.max(1, Math.floor((run && run.profileLevel) || 1));
  const perk = 0;
  const partyL = () => partyLevel(run);
  // V2 day / night phase multipliers (1 without a world / day-night)
  const phaseStat = (key) => { const dn = world && world.daynight; return dn && dn.enabled !== false && dn.stat ? dn.stat(key) : 1; };
  const fromEnemy = (s) => !!s && (s.kind === 'enemy' || s.team === 'enemy' || !!(s.owner && (s.owner.kind === 'enemy' || s.owner.team === 'enemy')));
  let lastPhase;

  // per-room transient state
  const leech = new Map();     // player -> fractional HP to heal
  const chainCd = new Map();   // player -> cooldown
  let leechT = 0;

  function stat(player, name, base) {
    switch (name) {
      case 'damage': return base * (1 + bv('sharp_edges', 'dmg') + cv('glass_blades', 'dmg')) * (1 + gp(player, 'grace_might'));
      case 'attackSpeed': return base * (1 + bv('quick_hands', 'aspd'));
      case 'moveSpeed': return base * (1 + bv('swift_feet', 'speed')) * (player && player.kind === 'player' ? phaseStat('heroSpeed') : 1);
      case 'maxHp': return base * (1 + bv('sturdy_soul', 'maxHp') + gp(player, 'grace_vitality')) * Math.pow(1 - CURSES.glass_blades.v.maxHp, c('glass_blades'));
      case 'crit': return base + bv('lucky_star', 'crit') + gp(player, 'grace_precision');
      case 'dashCd': return base * Math.max(0.4, 1 - bv('swift_feet', 'dashCd')) * (1 + cv('slow_dawn', 'dashCd'));
      case 'skillCd': return base * Math.pow(1 - BLESSINGS.focus_flow.v.skillCd, b('focus_flow')) * (1 + cv('slow_dawn', 'skillCd')) * (1 - gp(player, 'grace_haste'));
      case 'ultGain': return base * (1 + bv('focus_flow', 'ultGain'));
      case 'prayRate': return base * (1 + bv('faithful_step', 'pray')) * Math.pow(1 - CURSES.praying_pressure.v.pray, c('praying_pressure'));
      case 'reviveRate': return base * (1 + bv('second_wind', 'revive') + gp(player, 'grace_bond'));
      case 'reviveHp': return b('second_wind') ? Math.max(base, BLESSINGS.second_wind.v.hp) : base;
      case 'sanityDrain': return base * Math.pow(1 - BLESSINGS.calm_mind.v.sanityDrain, b('calm_mind')) * (1 + cv('whispers', 'sanityDrain'));
      case 'altarRadius': return base * (1 + bv('bright_heart', 'altarRadius')) * Math.pow(1 - CURSES.heavy_dark.v.altarRadius, c('heavy_dark'));
      case 'damageTaken': return base * (1 + cv('fragile', 'taken')) * soloTaken;
      case 'takenPreDef': return base * (1 + cv('fragile', 'taken')) * soloTaken;
      case 'shrineDef': return base * (1 + gp(player, 'grace_glow'));     // Iron Skin: DEF, set in player.js applyBuild
      case 'shrineMdef': return base * (1 + gp(player, 'grace_resolve')); // Spirit Ward: M.DEF
      case 'stageHealPct': return base + gp(player, 'grace_guardian');    // Guardian: share of max HP healed on a stage clear (march.js)
      case 'projectiles': return base + b('split_shot');
      case 'arc': return base * (1 + bv('split_shot', 'arc'));
      case 'feathers': return base * diff.feathers * (1 + g('grace_fortune')) * phaseStat('featherMul');
      case 'phaseFeathers': { const dn = world && world.daynight; return base * (dn && dn.featherMul ? dn.featherMul() : 1); }
      case 'levelPerk': return base;
      default: return base;
    }
  }

  function enemyStat(enemy, name, base) {
    switch (name) {
      case 'hp': {
        const ph = phaseStat('enemyHp'), pm = enemy && enemy.boss ? 1 + (ph - 1) * DAYNIGHT.bossHpMul : ph;
        return base * (1 + cv('restless_dead', 'hp') * (enemy && enemy.boss ? 0.5 : 1)) * (enemy && enemy.elite && !enemy.boss ? eliteHp : 1) * pm
          * (1 + V3.lvlHp * (partyL() - 1));
      }
      case 'speed': {
        const m = phaseStat('enemySpeed');
        if (enemy && typeof enemy === 'object') enemy._dnSpd = m;   // rescaled live when the phase changes (update)
        return base * (1 + cv('frenzy', 'speed')) * m;
      }
      case 'attackSpeed': return base * (1 + cv('frenzy', 'aspd'));
      default: return base;
    }
  }

  // ------------------------------------------------------------------ reactions
  function chainSpark(w, src, target) {
    const n = BLESSINGS.chain_spark.v.targets, dmg = BLESSINGS.chain_spark.v.dmg * b('chain_spark');
    const hit = new Set([target]);
    let from = target;
    w.game && w.game.audio.sfx('thunder', { vol: 0.45, pitch: 1.3 + Math.random() * 0.3 });
    for (let k = 0; k < n; k++) {
      let best = null, bd = CHAIN.range * CHAIN.range;
      for (const e of w.enemies) {
        if (hit.has(e) || e.dead || e._killed || e.hp <= 0 || e.untargetable) continue;
        const dx = e.x - from.x, dy = e.y - from.y, d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) break;
      hit.add(best);
      const fh = (from.height || 90) * 0.5, th = (best.height || 90) * 0.5;
      w.fx.lightning(from.x, from.y - fh, best.x, best.y - th, CHAIN.color);
      w.particles.burst('spark', best.x, best.y - th, 6, { color: CHAIN.color });
      dealDamage(w, best, dmg, { source: src, kind: 'lightning', proc: true, color: '#bff4ff', stun: 0.15 });
      from = best;
    }
  }

  function kaboom(w, enemy, killer, gen) {
    const v = BLESSINGS.kaboom.v, R = v.r, dmg = v.dmg * b('kaboom');
    const x = enemy.x, y = enemy.y;
    spawnEffect(w, {
      x, y, life: 0.16 + gen * 0.05,
      ground(e, ctx) { // quick swelling warning ring
        const k = e.t / e.life;
        ctx.save(); ctx.globalAlpha = 0.5 * k; ctx.strokeStyle = '#ffb040'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.ellipse(x, y, R * k, R * k * 0.6, 0, 0, TAU); ctx.stroke(); ctx.restore();
      },
      end(e, ww) {
        ww.fx.burst(x, y - 20, R, '#ff8a3a');
        ww.fx.ring(x, y, 20, R, '#ffd27a', 0.3, 10);
        ww.particles.burst('fire', x, y - 30, 14, { r: 30 });
        ww.particles.burst('debris', x, y - 10, 6, { r: 20 });
        ww.shake(5, 0.15);
        if (ww.game) ww.game.audio.sfx('explosion', { vol: 0.55, pitch: 1.15 - Math.min(0.3, gen * 0.05) });
        const src = killer && killer.kind === 'player' ? killer : null;
        hitCircle(ww, src, x, y, R, dmg, { team: 'player', kind: 'fire', proc: true, knockback: 120 });
      },
    });
  }

  function dropMote(w, enemy) {
    const v = BLESSINGS.soul_harvest.v;
    const m = spawnHealMote(w, enemy.x, enemy.y - 4, { heal: v.heal, sanity: v.sanity, life: 14 });
    if (m) m.isMote = true;
    w.particles.burst('heal', enemy.x, enemy.y - 40, 6, { color: '#8dffd6' });
  }

  function spawnOrbs(w, p, count) {
    const hitAt = new WeakMap();
    spawnEffect(w, {
      x: p.x, y: p.y, life: 1e9, data: { p, count, a: rng.range(0, TAU), on: 1 },
      update(e, ww, dt) {
        const pl = e.data.p;
        if (!pl || pl.dead || !ww.players.includes(pl)) { e.dead = true; return; }
        e.x = pl.x; e.y = pl.y + 1;
        e.data.a += ORB.speed * dt;
        const active = !pl.downed;
        e.data.on += ((active ? 1 : 0) - e.data.on) * Math.min(1, dt * 6);
        if (!active) return;
        const n = e.data.count;
        for (let i = 0; i < n; i++) {
          const a = e.data.a + (i / n) * TAU;
          const ox = pl.x + Math.cos(a) * ORB.radius, oy = pl.y + Math.sin(a) * ORB.radius * 0.62;
          for (const en of ww.enemies) {
            if (en.dead || en._killed || en.hp <= 0 || en.untargetable || en.state === 'spawn') continue;
            const rr = ORB.size + (en.r || 20);
            const dx = en.x - ox, dy = en.y - oy;
            if (dx * dx + dy * dy > rr * rr) continue;
            const t = hitAt.get(en) || 0;
            if (ww.time < t) continue;
            hitAt.set(en, ww.time + ORB.hitCd);
            dealDamage(ww, en, BLESSINGS.guardian_orbs.v.dmg, { source: pl, kind: 'holy', proc: true, knockback: ORB.knock, kx: dx, ky: dy, color: '#fff2b0' });
            ww.particles.burst('holy', ox, oy - ORB.height, 5, { r: 8 });
            if (ww.game) ww.game.audio.sfx('holy', { vol: 0.25, pitch: 1.6 });
          }
        }
      },
      top(e, ctx, ww) {
        const pl = e.data.p, on = e.data.on;
        if (!pl || on < 0.05) return;
        const n = e.data.count;
        const a0 = ctx.globalAlpha;
        ctx.globalAlpha = a0 * on;
        for (let i = 0; i < n; i++) {
          const a = e.data.a + (i / n) * TAU;
          const ox = pl.x + Math.cos(a) * ORB.radius, oy = pl.y + Math.sin(a) * ORB.radius * 0.62 - ORB.height + Math.sin(ww.time * 4 + i) * 4;
          // trail
          for (let k = 1; k <= 3; k++) {
            const ta = a - k * 0.16;
            const tx = pl.x + Math.cos(ta) * ORB.radius, ty = pl.y + Math.sin(ta) * ORB.radius * 0.62 - ORB.height;
            glow(ctx, tx, ty, (16 - k * 3), '#ffe39a', 0.35 - k * 0.08);
          }
          glow(ctx, ox, oy, 46, '#ffc84a', 0.6);
          ctx.beginPath(); ctx.arc(ox, oy, 10, 0, TAU);
          ctx.fillStyle = '#fff8dc'; ctx.fill();
          ctx.lineWidth = 3; ctx.strokeStyle = '#ffb02a'; ctx.stroke();
          ctx.beginPath(); ctx.arc(ox - 3, oy - 3, 3.5, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill();
        }
        ctx.globalAlpha = a0;
      },
      lights(e, L) {
        const pl = e.data.p;
        if (pl && !pl.downed) L.add(pl.x, pl.y - 20, 150, { color: '#ffe39a', intensity: 0.45, glow: 0.25 });
      },
    });
  }

  return {
    difficulty: diff,
    profileLevel: level, levelPerk: perk, partyLevel: partyL,
    has(id) { return b(id) + c(id); },
    blessings: B, curses: C, grace,
    stat, enemyStat,
    outgoing(source, target, amount) {
      if (source && source.kind === 'player') return amount * stat(source, 'damage', 1) * (target && target.kind === 'enemy' && (target.boss || target.elite) ? 1 + gp(source, 'grace_slayer') : 1);
      return amount;
    },
    incoming(source, target, amount) {
      if (target && target.kind === 'player') {
        const ph = fromEnemy(source) ? phaseStat('enemyDmg') : 1;
        return amount * stat(target, 'takenPreDef', 1) * (source && source.elite && !source.boss ? eliteDmg : 1) * ph;
      }
      return amount;
    },
    onHit(w, src, target, amount, opts = {}) {
      if (!src || src.kind !== 'player' || !target || target.kind !== 'enemy') return;
      if (b('vampiric_glow')) leech.set(src, (leech.get(src) || 0) + amount * bv('vampiric_glow', 'leech'));
      const alive = !(target.dead || target._killed || target.hp <= 0);
      if (alive && b('ember_touch')) {
        applyStatus(target, { burn: { dps: BLESSINGS.ember_touch.v.dps * b('ember_touch'), dur: BLESSINGS.ember_touch.v.dur }, source: src });
      }
      if (alive && b('frost_bite') && rng.chance(Math.min(1, bv('frost_bite', 'chance')))) {
        const v = BLESSINGS.frost_bite.v;
        applyStatus(target, { chill: v.dur, slow: { amt: v.slow, dur: v.dur } });
        w.particles.burst('ice', target.x, target.y - (target.height || 80) * 0.5, 5, { r: 14 });
      }
      if (b('chain_spark') && !(chainCd.get(src) > 0) && rng.chance(Math.min(0.9, bv('chain_spark', 'chance')))) {
        chainCd.set(src, CHAIN.cd);
        chainSpark(w, src, target);
      }
    },
    onKill(w, enemy, killer) {
      if (!enemy || enemy.kind !== 'enemy' || enemy.boss) return;
      const byParty = !!(killer && (killer.kind === 'player' || (killer.owner && killer.owner.kind === 'player')));
      if (!byParty) return;
      if (b('kaboom') && rng.chance(Math.min(1, bv('kaboom', 'chance')))) kaboom(w, enemy, killer.kind === 'player' ? killer : killer.owner, 0);
      if (b('soul_harvest') && rng.chance(Math.min(1, bv('soul_harvest', 'chance')))) dropMote(w, enemy);
    },
    onRoomStart(w) {
      leech.clear(); chainCd.clear(); leechT = 0;
      const n = b('guardian_orbs') * BLESSINGS.guardian_orbs.v.orbs;
      if (n > 0) for (const p of w.players) spawnOrbs(w, p, Math.min(8, n));
    },
    update(w, dt) {
      // monster speed follows the day / night phase (Dusk / Blood Moon) for monsters already in the room
      const dn = w && w.daynight, ph = dn ? dn.phase : null;
      if (ph !== lastPhase) {
        lastPhase = ph;
        const m = phaseStat('enemySpeed');
        const fix = (e) => { if (e && e._dnSpd && e._dnSpd !== m && e.baseSpeed > 0) { e.baseSpeed *= m / e._dnSpd; e._dnSpd = m; } };
        for (const e of w.enemies) fix(e);
        if (w.pending) for (const q of w.pending) fix(q.enemy);
      }
      for (const [p, t] of chainCd) if (t > 0) chainCd.set(p, t - dt);
      leechT += dt;
      if (leechT >= 0.4 && leech.size) {
        leechT = 0;
        for (const [p, v] of leech) {
          if (v >= 1 && !p.downed && !p.dead) {
            const amt = Math.floor(v);
            leech.set(p, v - amt);
            if (p.hp < p.maxHp) { heal(w, p, amt, p); if (Math.random() < 0.5) w.particles.emit('heal', p.x, p.y - 60, { n: 2, color: '#ff7a9a' }); }
          }
        }
      }
    },
  };
}
