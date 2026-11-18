// Courage (V2 name of "sanity"; Rules agent) — GDD_V2 §2/§3 on top of GDD §4.1.
// Inside a light source (Sanctuary, burning ground, campfire) or ANY captured flag's zone (V2.1: flags give no light,
// zone membership = p.zone.any from flag_zone.js): +12/s. The old Rally buff is gone (p.radiant stays false; the flag
// types replace it). Outside Courage only DRAINS while the world's
// day/night phase is Night / Blood Moon / Eclipse (-6/s x sanityDrain mods); by Day / Dusk / Dawn it regenerates
// (+5/s). < 40 at night: Dread (-15 % dmg, purple wisps, bubbles). 0: Fear (3 % max HP / s, "Help! I can't see!").
// A world without day/night (world.daynight null) keeps the V1 rule: drain everywhere outside the light (-7/s).
import { SANITY } from '../data/config.js';
import { dealDamage } from './combat.js';
import { rng } from '../core/math.js';

const DREAD_LINES = ["I'm getting scared...", "It's so dark...", 'Where is the flag?!'];

/** Does Courage drain outside the light right now? */
export function courageDrains(world) {
  const dn = world && world.daynight;
  return dn ? dn.drains() : true;
}

/** Per-step courage update for one hero. Sets p.inLight / p.safe (light or flag zone) / dread / fear. */
export function updateSanity(world, p, dt) {
  if (p.downed || p.dead) { p.radiant = false; p.dread = false; p.fear = false; p.inLight = false; p.safe = false; return; }
  if (p.isSpirit) { p.sanity = SANITY.max; p.radiant = p.dread = p.fear = false; return; }
  if (p.sanity == null) p.sanity = SANITY.max;
  const lit = world.lightAt(p.x, p.y);
  const wasSafe = !!p.safe, wasDread = !!p.dread, wasFear = !!p.fear;
  const dark = courageDrains(world);
  const dn = world.daynight;
  p.inLight = lit > SANITY.lightThreshold;
  p.safe = p.inLight || !!(p.zone && p.zone.any);
  if (p.safe) p.sanity = Math.min(SANITY.max, p.sanity + SANITY.inLight * dt);
  else if (!world.over) {
    if (!dn) p.sanity = Math.max(0, p.sanity + SANITY.outLight * world.mods.stat(p, 'sanityDrain', 1) * dt);
    else if (dark) p.sanity = Math.max(0, p.sanity + SANITY.nightDrain * world.mods.stat(p, 'sanityDrain', 1) * dt);
    else p.sanity = Math.min(SANITY.max, p.sanity + SANITY.dayRegen * dt);
  }
  p.radiant = false;
  p.dread = dark && !p.safe && p.sanity < SANITY.dread;
  p.fear = dark && p.sanity <= 0;
  const v = (p.hero && p.hero.voice) || {};
  p._sanityT = (p._sanityT || 0) - dt;

  // transitions
  if (p.safe && !wasSafe && (p._litT == null || world.time - p._litT > 3)) {
    p._litT = world.time;
    world.particles.burst('holy', p.x, p.y - 50, 8, { r: 26 });
    if (wasDread) world.fx.number(p.x, p.y - (p.height || 110) - 20, 0, { text: 'Phew!', color: '#ffe08a' });
  }
  if (p.dread && !wasDread && !p.fear) { p._sanityT = Math.min(p._sanityT, 0.4); world.particles.burst('shadow', p.x, p.y - 60, 10, { r: 30 }); }
  if (p.fear && !wasFear) {
    p._sanityT = 0;
    if (!p.isBot && world.fx.flashScreen) world.fx.flashScreen('#3a0a5a', 0.4, 0.35);
    if (world.game) world.game.audio.sfx('curse', { vol: 0.5, pitch: 0.7 });
    world.fx.number(p.x, p.y - (p.height || 110) - 24, 0, { text: 'NO COURAGE!', color: '#c49aff' });
  }

  if (p.fear) {
    p._fearAcc = (p._fearAcc || 0) + p.maxHp * SANITY.fearHpPerSec * dt;
    if (p._fearAcc >= 2 && !world.over) {
      const d = Math.floor(p._fearAcc); p._fearAcc -= d;
      dealDamage(world, p, d, { kind: 'dark', isDot: true, effectTick: true, silent: true, noFx: true, ignoreInvuln: true, color: '#b07aff', crit: false, proc: false });   // d is already HP points (audit 2026-10-25: was converted to % max HP twice)
    }
    if (p._sanityT <= 0) { if (p.say) p.say(v.fear || "Help! I can't see!", 2.5); p._sanityT = 8; }
  } else if (p.dread) {
    if (p._sanityT <= 0) {
      const line = rng.chance(0.5) ? rng.pick(DREAD_LINES) : (v.dread || DREAD_LINES[1]);
      if (p.say) p.say(line, 2.5);
      p._sanityT = 11 + Math.random() * 5;
    }
  }
  // (Zone auras and Dread/Fear wisps are drawn continuously by Player.renderTop.)
}
