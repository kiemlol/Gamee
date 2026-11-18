// V2.1 flag types + zone buffs (GDD_V2 §2). Every flag has a fixed type rolled at room build (arena.js):
//   green  = +1 % max HP every 3 s          blue = skill / dash cooldowns x0.7 (tick 1/0.7 faster)
//   red    = +25 % damage for ranged / magic heroes (HEROES[id].attackType !== 'melee'), skills + ults included
//   yellow = the first yellow capture of a room summons a SPIRIT ally (spirit.js)
// Flags give no light any more: Courage regenerates at night inside ANY captured zone (sanity.js reads p.zone.any).
// updateZoneBuffs(world, dt) runs once per world step (world.js) and writes p.zone = {green, blue, red, yellow, any}
// on every hero (world.players + world.allies); world.zoneBuffs(p) returns it.
import { FLAG_ZONE } from '../data/config.js';
import { rng } from '../core/math.js';
import { heal } from './combat.js';

export const FLAG_TYPES = {
  green: { id: 'green', name: 'MEND', col: '#4ee36a', dark: '#1f6a33', icon: 'heart', desc: '+1% HP / 3s' },
  blue: { id: 'blue', name: 'HASTE', col: '#3fa9ff', dark: '#1a4f86', icon: 'hourglass', desc: '-30% cooldowns' },
  red: { id: 'red', name: 'FURY', col: '#ff4d4d', dark: '#8a1f24', icon: 'sword', desc: '+25% ranged/magic dmg' },
  yellow: { id: 'yellow', name: 'SPIRIT', col: '#ffd23f', dark: '#8a6a10', icon: 'exp_star', desc: 'summons a spirit ally' },
};
export const FLAG_TYPE_IDS = FLAG_ZONE.types;
export const flagType = (id) => FLAG_TYPES[id] || FLAG_TYPES.green;

/** n flag types, all different while n <= 4 (shuffled with the seeded rng). */
export function rollFlagTypes(n, r = rng) {
  const out = [];
  while (out.length < n) out.push(...r.shuffle(FLAG_TYPE_IDS.slice()));
  return out.slice(0, n);
}

/** Is this hero's damage boosted by a red zone? (ranged / magic heroes only) */
export function isRangedHero(p) {
  const t = p && p.hero && p.hero.attackType;
  return !!t && t !== 'melee';
}

const EMPTY = Object.freeze({ green: false, blue: false, red: false, yellow: false, any: false });

/** Zone buffs at a point: {green, blue, red, yellow, any}. */
export function zoneBuffsAt(world, x, y, out = {}) {
  out.green = out.blue = out.red = out.yellow = out.any = false;
  for (const a of world.altars || []) {
    if (!a.lit || !a.type) continue;
    const R = a.radius ? a.radius() : 0;
    if (R > 0 && (a.x - x) * (a.x - x) + (a.y - y) * (a.y - y) < R * R) { out[a.type] = true; out.any = true; }
  }
  return out;
}

function tickHero(world, p, dt) {
  if (p.dead || p.downed) { p.zone = EMPTY; p._zoneHealT = 0; return; }
  const z = p.zone && p.zone !== EMPTY ? p.zone : (p.zone = {});
  zoneBuffsAt(world, p.x, p.y, z);
  if (z.green && !world.over) {
    p._zoneHealT = (p._zoneHealT || 0) + dt;
    if (p._zoneHealT >= FLAG_ZONE.healEvery) {
      p._zoneHealT -= FLAG_ZONE.healEvery;
      if (p.hp < p.maxHp) {
        heal(world, p, Math.max(1, p.maxHp * FLAG_ZONE.healPct), null);
        world.particles.burst('heal', p.x, p.y - (p.height || 100) * 0.5, 5, { r: 26 });
      }
    }
  } else p._zoneHealT = 0;
}

/** Per-step zone buffs for every hero (players + spirit allies). */
export function updateZoneBuffs(world, dt) {
  for (const p of world.players) tickHero(world, p, dt);
  for (const p of world.allies || []) tickHero(world, p, dt);
}

/** Cooldown tick multiplier (blue zone). */
export const cdRate = (p) => (p.zone && p.zone.blue ? 1 / FLAG_ZONE.cdMul : 1);
