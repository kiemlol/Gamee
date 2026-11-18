// Kit tuning, group g (see ./index.js for the format). Filled from the ability kits' former hard-coded numbers.
export const TUNING_G = {
  sumi: {
    basic: {
      fanDeg: { v: 10, label: 'Multi-shot fan angle per bolt', unit: 'deg', min: 0, max: 45 },
      projR: { v: 15, label: 'Ink Stroke hit radius', unit: 'px', min: 1, max: 60 },
    },
    skill: {
      castLock: { v: 0.3, label: 'Seal Glyph cast lock', unit: 's', min: 0, max: 2 },
      knockback: { v: 40, label: 'Seal Glyph knockback', unit: 'px', min: 0, max: 400 },
    },
    ult: {
      castLock: { v: 0.45, label: 'Scroll cast lock', unit: 's', min: 0, max: 2 },
      markEvery: { v: 3, label: 'Every Nth character aims at a foe', unit: '', min: 1, max: 20 },
      charKb: { v: 12, label: 'Character burst knockback', unit: 'px', min: 0, max: 200 },
      sealDelay: { v: 0.12, label: 'Seal delay after last burst', unit: 's', min: 0, max: 2 },
      sealRPad: { v: 60, label: 'Seal hit radius padding', unit: 'px', min: 0, max: 400 },
      sealKb: { v: 30, label: 'Seal stamp knockback', unit: 'px', min: 0, max: 300 },
    },
  },
  solenne: {
    basic: {
      fanDeg: { v: 12, label: 'Multi-shot fan angle per bolt', unit: 'deg', min: 0, max: 45 },
      projR: { v: 12, label: 'Sun-Sigil Bolt hit radius', unit: 'px', min: 1, max: 60 },
    },
    skill: {
      castLock: { v: 0.25, label: 'Sunwell Circle cast lock', unit: 's', min: 0, max: 2 },
    },
    ult: {
      castLock: { v: 0.45, label: 'Solar Tide cast lock', unit: 's', min: 0, max: 2 },
      healTick: { v: 0.5, label: 'Sun heal-over-time tick', unit: 's', min: 0.05, max: 4 },
    },
  },
  invo: {
    basic: {
      fanDeg: { v: 10, label: 'Multi-shot fan angle per bolt', unit: 'deg', min: 0, max: 45 },
      projR: { v: 14, label: 'Crescent Bolt hit radius', unit: 'px', min: 1, max: 60 },
    },
    skill: {
      castLock: { v: 0.25, label: 'Moonlit Crescent cast lock', unit: 's', min: 0, max: 2 },
      spawnFwd: { v: 30, label: 'Crescent start distance ahead', unit: 'px', min: 0, max: 200 },
      backTol: { v: 40, label: 'Crescent hit depth behind front', unit: 'px', min: 0, max: 200 },
    },
    ult: {
      castLock: { v: 0.4, label: 'Falling Star cast lock', unit: 's', min: 0, max: 2 },
    },
  },
  zenvoker: {
    basic: {
      fanDeg: { v: 10, label: 'Multi-shot fan angle per bolt', unit: 'deg', min: 0, max: 45 },
      projR: { v: 12, label: 'Orb bolt hit radius', unit: 'px', min: 1, max: 60 },
      projRBig: { v: 15, label: 'Purple (3rd) orb hit radius', unit: 'px', min: 1, max: 60 },
    },
    skill: {
      castLock: { v: 0.3, label: 'Starfall Beam cast lock', unit: 's', min: 0, max: 2 },
      knockback: { v: 30, label: 'Starfall Beam knockback', unit: 'px', min: 0, max: 300 },
      screenReach: { v: 1400, label: 'Beam reach when no camera', unit: 'px', min: 0, max: 5600 },
    },
    ult: {
      castLock: { v: 0.4, label: 'Glacial Sanctum cast lock', unit: 's', min: 0, max: 2 },
      spikeDelay: { v: 0.12, label: 'Ice spike burst delay', unit: 's', min: 0, max: 2 },
      gripDur: { v: 0.12, label: 'Slow linger after leaving ice', unit: 's', min: 0, max: 2 },
    },
  },
  brynn: {
    basic: {
      heavyKbMul: { v: 2, label: 'Heavy Cut knockback multiplier', unit: 'x', min: 0, max: 8 },
    },
    skill: {
      castPad: { v: 0.12, label: 'Lunge Bash extra cast lock', unit: 's', min: 0, max: 2 },
      invulnPad: { v: 0.06, label: 'Lunge invuln beyond dash', unit: 's', min: 0, max: 2 },
      hitFwdX: { v: 30, label: 'Lunge hitbox ahead (x)', unit: 'px', min: 0, max: 200 },
      hitFwdY: { v: 20, label: 'Lunge hitbox ahead (y)', unit: 'px', min: 0, max: 200 },
    },
    ult: {
      ringDelay: { v: 0.15, label: 'Shockwave delay after whirls', unit: 's', min: 0, max: 2 },
      castPad: { v: 0.1, label: 'Rallying Whirl extra cast lock', unit: 's', min: 0, max: 2 },
      whirlKb: { v: 30, label: 'Whirl knockback', unit: 'px', min: 0, max: 300 },
    },
  },
  raija: {
    basic: {
      fanDeg: { v: 10, label: 'Multi-shot fan angle per spark', unit: 'deg', min: 0, max: 45 },
      projR: { v: 12, label: 'Orb Spark hit radius', unit: 'px', min: 1, max: 60 },
    },
    skill: {
      castLock: { v: 0.2, label: 'Lightning Strike cast lock', unit: 's', min: 0, max: 2 },
      reachPad: { v: 40, label: 'Target lock reach padding', unit: 'px', min: 0, max: 400 },
      lastKb: { v: 60, label: 'Last bolt knockback', unit: 'px', min: 0, max: 300 },
    },
    ult: {
      castLock: { v: 0.3, label: 'Storm Circle cast lock', unit: 's', min: 0, max: 2 },
    },
  },
  ayame: {
    basic: {
      stacksPer: { v: 1, label: 'Poison stacks per stab', unit: '', min: 0, max: 10 },
      pointBlank: { v: 8, label: 'Point-blank hit (ignores arc)', unit: 'px', min: 0, max: 60 },
    },
    skill: {
      castLock: { v: 0.15, label: 'Toxic Kunai cast lock', unit: 's', min: 0, max: 2 },
      projR: { v: 12, label: 'Kunai hit radius', unit: 'px', min: 1, max: 60 },
      knockback: { v: 40, label: 'Kunai knockback', unit: 'px', min: 0, max: 300 },
    },
    ult: {
      castLock: { v: 0.3, label: 'Venom Cloud cast lock', unit: 's', min: 0, max: 2 },
      firstTick: { v: 0.05, label: 'Cloud first damage tick', unit: 's', min: 0, max: 2 },
    },
    trait: {
      poisonTick: { v: 0.5, label: 'Poison damage tick interval', unit: 's', min: 0.05, max: 4 },
    },
  },
};
