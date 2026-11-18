// Kit tuning, group f (see ./index.js for the format). Filled from the ability kits' former hard-coded numbers.
// Kit file: src/game/abilities_v8/thief.js (hana, jinx, kit, mei, vesper, zahra).
export const TUNING_F = {
  jinx: {
    basic: {
      multiSpread: { v: 8, label: 'Multishot spread per extra card', unit: 'deg', min: 0, max: 45 },
      cardRadius: { v: 12, label: 'Trick card hit radius', unit: 'px', min: 1, max: 60 },
    },
    skill: {
      poisonTick: { v: 0.5, label: 'Poison damage tick interval', unit: 's', min: 0.05, max: 5 },
      extraPerProj: { v: 2, label: 'Extra cards per extra projectile', unit: '', min: 0, max: 20 },
      speedMinMul: { v: 0.95, label: 'Poison card min speed mul', unit: 'x', min: 0.1, max: 4 },
      speedVarMul: { v: 0.1, label: 'Poison card random speed mul', unit: 'x', min: 0, max: 2 },
      cardRadius: { v: 13, label: 'Poison card hit radius', unit: 'px', min: 1, max: 60 },
      fanDelay: { v: 0.06, label: 'Outer card launch delay', unit: 's', min: 0, max: 1 },
    },
    ult: {
      firstTick: { v: 0.05, label: 'Cyclone first tick delay', unit: 's', min: 0, max: 2 },
      pullPad: { v: 60, label: 'Pull reach beyond radius', unit: 'px', min: 0, max: 400 },
      pullMinDist: { v: 26, label: 'Pull stops within distance', unit: 'px', min: 0, max: 200 },
      elitePullMul: { v: 0.5, label: 'Pull strength vs elites', unit: 'x', min: 0, max: 2 },
      finaleKnockback: { v: 120, label: 'Finale knockback', unit: 'px', min: 0, max: 600 },
    },
  },
  vesper: {
    basic: {
      multiSpread: { v: 6, label: 'Multishot spread per extra bolt', unit: 'deg', min: 0, max: 45 },
      boltRadius: { v: 10, label: 'Crossbow bolt hit radius', unit: 'px', min: 1, max: 60 },
    },
    skill: {
      invulnPad: { v: 0.1, label: 'Hop-back extra invuln time', unit: 's', min: 0, max: 2 },
    },
    ult: {
      boomDelay: { v: 0.25, label: 'Dawn pillar delay after rain', unit: 's', min: 0, max: 3 },
      stakeKnockback: { v: 30, label: 'Falling stake knockback', unit: 'px', min: 0, max: 300 },
      boomKnockback: { v: 140, label: 'Dawn pillar knockback', unit: 'px', min: 0, max: 600 },
    },
  },
  kit: {
    basic: {
      comboReset: { v: 1.2, label: 'Combo resets after idle', unit: 's', min: 0.1, max: 10 },
      spinKnockbackMul: { v: 2, label: 'Spin knockback mul', unit: 'x', min: 0, max: 8 },
    },
    skill: {
      castPad: { v: 0.05, label: 'Dash extra cast lock', unit: 's', min: 0, max: 1 },
      invulnPad: { v: 0.12, label: 'Dash extra invuln time', unit: 's', min: 0, max: 2 },
    },
    ult: {
      castPad: { v: 0.12, label: 'Heist extra cast lock', unit: 's', min: 0, max: 2 },
      invulnPad: { v: 0.3, label: 'Heist extra invuln time', unit: 's', min: 0, max: 3 },
      repeatWeight: { v: 1.2, label: 'Target repeat avoidance', unit: 'x', min: 0, max: 10 },
      lastPenalty: { v: 3, label: 'Same-target-again penalty', unit: 'x', min: 1, max: 20 },
      bigMul: { v: 0.7, label: 'Elite/boss target preference', unit: 'x', min: 0.05, max: 4 },
      strikeKnockback: { v: 30, label: 'Blink strike knockback', unit: 'px', min: 0, max: 300 },
      jackpotDelay: { v: 0.06, label: 'Jackpot delay after strikes', unit: 's', min: 0, max: 2 },
    },
  },
  hana: {
    basic: {
      outTimeMul: { v: 1.5, label: 'Fan outbound time mul', unit: 'x', min: 0.1, max: 6 },
      maxReturnT: { v: 1.5, label: 'Fan max return time', unit: 's', min: 0, max: 10 },
      catchR: { v: 36, label: 'Fan catch radius', unit: 'px', min: 1, max: 200 },
      returnMaxMul: { v: 1.4, label: 'Return speed cap mul', unit: 'x', min: 0.05, max: 6 },
      returnStartMul: { v: 0.35, label: 'Return start speed mul', unit: 'x', min: 0, max: 4 },
      returnAccel: { v: 2.6, label: 'Return speed ramp per s', unit: 'x', min: 0, max: 20 },
      width: { v: 54, label: 'Fan hit width', unit: 'px', min: 1, max: 300 },
      knockback: { v: 25, label: 'Fan knockback', unit: 'px', min: 0, max: 300 },
      multiSpread: { v: 12, label: 'Multishot spread per extra fan', unit: 'deg', min: 0, max: 60 },
    },
    ult: {
      firstTick: { v: 0.1, label: 'Garden first tick delay', unit: 's', min: 0, max: 2 },
      slowDur: { v: 0.6, label: 'Garden slow duration', unit: 's', min: 0, max: 10 },
      healInterval: { v: 0.5, label: 'Garden heal interval', unit: 's', min: 0.05, max: 5 },
    },
  },
  mei: {
    basic: {
      cutKnockbackMul: { v: 0.5, label: 'Feather cut knockback mul', unit: 'x', min: 0, max: 4 },
      comboReset: { v: 1, label: 'Combo resets after idle', unit: 's', min: 0.1, max: 10 },
      finalKnockbackMul: { v: 1.8, label: 'Swallow Sweep knockback mul', unit: 'x', min: 0, max: 8 },
    },
    skill: {
      dartHomingRange: { v: 420, label: 'Dart homing range', unit: 'px', min: 0, max: 2000 },
      dartRadius: { v: 9, label: 'Dart hit radius', unit: 'px', min: 1, max: 60 },
      minAimDist: { v: 60, label: 'Short-aim threshold', unit: 'px', min: 0, max: 400 },
      shortAimMul: { v: 0.7, label: 'Short-aim leap distance mul', unit: 'x', min: 0, max: 2 },
      castPad: { v: 0.05, label: 'Dive extra cast lock', unit: 's', min: 0, max: 1 },
      invulnPad: { v: 0.15, label: 'Dive extra invuln time', unit: 's', min: 0, max: 2 },
      landKnockback: { v: 90, label: 'Landing burst knockback', unit: 'px', min: 0, max: 400 },
    },
    ult: {
      birdSpeed: { v: 560, label: 'Swallow base speed', unit: 'px/s', min: 50, max: 2400 },
      birdSpeedVar: { v: 120, label: 'Swallow random extra speed', unit: 'px/s', min: 0, max: 1000 },
      startDelay: { v: 0.28, label: 'Swallow first hunt delay', unit: 's', min: 0, max: 3 },
      startDelayVar: { v: 0.2, label: 'Swallow random extra delay', unit: 's', min: 0, max: 3 },
      claimWeight: { v: 0.7, label: 'Spread-out target weight', unit: 'x', min: 0, max: 10 },
      bigMul: { v: 0.75, label: 'Elite/boss target preference', unit: 'x', min: 0.05, max: 4 },
      turnRate: { v: 6.5, label: 'Swallow turn rate (idle)', unit: '', min: 0.5, max: 40 },
      chaseTurn: { v: 9, label: 'Swallow turn rate (diving)', unit: '', min: 0.5, max: 40 },
      chaseSpeedMul: { v: 1.35, label: 'Diving speed mul', unit: 'x', min: 0.1, max: 6 },
      knockback: { v: 25, label: 'Swallow hit knockback', unit: 'px', min: 0, max: 300 },
      diveCd: { v: 0.42, label: 'Delay between dives', unit: 's', min: 0, max: 5 },
    },
  },
  zahra: {
    basic: {
      comboReset: { v: 1.2, label: 'Combo resets after idle', unit: 's', min: 0.1, max: 10 },
      spinKnockbackMul: { v: 1.6, label: 'Spin knockback mul', unit: 'x', min: 0, max: 8 },
    },
    skill: {
      mirageFirstTick: { v: 0.1, label: 'Mirage first tick delay', unit: 's', min: 0, max: 2 },
      mirageSlowDur: { v: 0.5, label: 'Mirage slow duration', unit: 's', min: 0, max: 10 },
      castPad: { v: 0.05, label: 'Dash extra cast lock', unit: 's', min: 0, max: 1 },
      invulnPad: { v: 0.12, label: 'Dash extra invuln time', unit: 's', min: 0, max: 2 },
      dashKnockback: { v: 60, label: 'Dash hit knockback', unit: 'px', min: 0, max: 400 },
      midMirageAt: { v: 0.55, label: 'Second mirage at dash fraction', unit: 'x', min: 0, max: 1 },
    },
    ult: {
      outerSpin: { v: 2.6, label: 'Outer blades spin speed', unit: '', min: 0, max: 20 },
      innerSpin: { v: 3.6, label: 'Inner blades spin speed', unit: '', min: 0, max: 20 },
      outerRingR: { v: 0.76, label: 'Outer blade ring (x radius)', unit: 'x', min: 0, max: 2 },
      innerRingR: { v: 0.36, label: 'Inner blade ring (x radius)', unit: 'x', min: 0, max: 2 },
      breathe: { v: 0.12, label: 'Blade ring breathing (x radius)', unit: 'x', min: 0, max: 1 },
      firstTick: { v: 0.1, label: 'Blade first tick delay', unit: 's', min: 0, max: 2 },
      bladeKnockback: { v: 12, label: 'Blade knockback', unit: 'px', min: 0, max: 200 },
    },
  },
};
