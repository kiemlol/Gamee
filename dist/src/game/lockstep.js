// DETERMINISTIC FIGHT STEP (shared by PvP fights, game/pvp.js, and World Boss hunts, game/wb_fight.js; docs/design/
// world_boss.md §3.3): a fight is a pure function of (seed, teams, input frames, engine version) when every fixed-DT
// update runs with
//   * Math.random = the fight's own seeded mulberry32 stream (render keeps the real one),
//   * core/math.js rng = the fight's own seeded state (swapped in around each step),
//   * the graphics options that change what World.update does pinned to the defaults (CANON).
// makeStepper(game, seed) wraps a function in exactly that discipline; the server's re-sim verifier
// (server/wb_verify.mjs) runs the same code headless and must get the same numbers.
import { Q } from '../core/quality.js';
import { rng } from '../core/math.js';

/** mulberry32 -> () => [0, 1) */
export function mulberry32(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// graphics options pinned while a fight step runs (they change what World.update does / how much seeded random it draws)
export const CANON = { weather: true, hitstop: true, bubbles: true, dmgNumbers: 'all', critStyle: 'new' };
/** Graphics options -> the defaults for one fight step (returns what to restore). */
export function canonOn(game) {
  const saved = {};
  for (const k in CANON) { saved[k] = Q[k]; Q[k] = CANON[k]; }
  const st = game && game.settings;
  if (st) { saved._shake = st.shake; st.shake = true; }
  return saved;
}
export function canonOff(game, saved) {
  for (const k in CANON) Q[k] = saved[k];
  const st = game && game.settings;
  if (st) st.shake = saved._shake;
}
/** A seeded stepper: run(fn) executes fn with the fight's Math.random / rng / canon options and keeps the fight's rng
 *  state between calls. salt values match game/pvp.js (seed ^ 0x2545f491 for Math.random, seed ^ 0x6c8e9cf5 for rng). */
export function makeStepper(game, seed) {
  const rnd = mulberry32((seed >>> 0) ^ 0x2545f491);
  let rngFight = ((seed >>> 0) ^ 0x6c8e9cf5) >>> 0 || 1;
  return {
    run(fn, canon = true) {
      const real = Math.random, keep = rng.state, saved = canon ? canonOn(game) : null;
      rng.state = rngFight; Math.random = rnd;
      try { return fn(); } finally { Math.random = real; rngFight = rng.state; rng.state = keep; if (saved) canonOff(game, saved); }
    },
  };
}
