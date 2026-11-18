// Kit tuning, group c (see ./index.js for the format). Filled from the ability kits' former hard-coded numbers.
export const TUNING_C = {
  zhaoyun: {
    skill: {
      castPad: { v: 0.14, label: 'Charge cast lock after dash', unit: 's', min: 0, max: 1 },
      invulnPad: { v: 0.08, label: 'Charge invuln after dash', unit: 's', min: 0, max: 1 },
      thrustKbMul: { v: 1.3, label: 'Finishing thrust knockback mult', unit: 'x', min: 0, max: 5 },
    },
    ult: {
      aimSearchR: { v: 280, label: 'Target search radius at aim point', unit: 'px', min: 0, max: 1200 },
      noTargetDistMul: { v: 0.6, label: 'No-target warp dist (x range)', unit: 'x', min: 0, max: 2 },
      finalDelay: { v: 0.12, label: 'Delay before final sweep', unit: 's', min: 0, max: 1 },
      castPad: { v: 0.1, label: 'Ult cast lock padding', unit: 's', min: 0, max: 1 },
      invulnPad: { v: 0.25, label: 'Ult invuln padding', unit: 's', min: 0, max: 1 },
      hitKnockback: { v: 20, label: 'Flurry hit knockback', unit: 'px', min: 0, max: 200 },
    },
  },
  zhugeliang: {
    basic: {
      fanDeg: { v: 10, label: 'Multishot fan step', unit: 'deg', min: 0, max: 45 },
      projR: { v: 14, label: 'Feather blade hit radius', unit: 'px', min: 1, max: 60 },
    },
    skill: {
      castLock: { v: 0.3, label: 'Dragon Flock cast lock', unit: 's', min: 0, max: 2 },
    },
    ult: {
      castLock: { v: 0.45, label: 'East Wind cast lock', unit: 's', min: 0, max: 2 },
    },
  },
  machao: {
    basic: {
      rideKbMul: { v: 1.4, label: 'Mounted sweep knockback mult', unit: 'x', min: 0, max: 5 },
    },
    skill: {
      laneBack: { v: 30, label: 'Stampede lane start behind him', unit: 'px', min: 0, max: 200 },
    },
    ult: {
      castLock: { v: 0.25, label: 'Mount cast lock', unit: 's', min: 0, max: 2 },
      rideMass: { v: 60, label: 'Min body mass while riding', unit: '', min: 0, max: 240 },
      repressMinT: { v: 0.35, label: 'Min ride time before re-press roar', unit: 's', min: 0, max: 5 },
      roarKnockback: { v: 150, label: 'Lion roar knockback', unit: 'px', min: 0, max: 600 },
    },
  },
  pangtong: {
    basic: {
      fanDeg: { v: 10, label: 'Multishot fan step', unit: 'deg', min: 0, max: 45 },
      projR: { v: 14, label: 'Ember orb hit radius', unit: 'px', min: 1, max: 60 },
    },
    skill: {
      castLock: { v: 0.3, label: 'Chain-Link cast lock', unit: 's', min: 0, max: 2 },
    },
    ult: {
      castLock: { v: 0.45, label: 'Ember Storm cast lock', unit: 's', min: 0, max: 2 },
    },
  },
  huangzhong: {
    basic: {
      fanDeg: { v: 8, label: 'Multishot fan step', unit: 'deg', min: 0, max: 45 },
      projR: { v: 10, label: 'Golden arrow hit radius', unit: 'px', min: 1, max: 60 },
    },
    skill: {
      launchOff: { v: 0.6, label: 'Seeker launch off-line angle (rad)', unit: '', min: 0, max: 3 },
      knockback: { v: 40, label: 'Seeker arrow knockback', unit: 'px', min: 0, max: 200 },
      projR: { v: 14, label: 'Seeker arrow hit radius', unit: 'px', min: 1, max: 60 },
      retargetR: { v: 700, label: 'Seeker re-lock search radius', unit: 'px', min: 0, max: 2800 },
      hitPad: { v: 4, label: 'Seeker hit test padding', unit: 'px', min: 0, max: 40 },
      castLock: { v: 0.2, label: 'Seeker cast lock', unit: 's', min: 0, max: 2 },
    },
    ult: {
      castLock: { v: 0.4, label: 'Arrow rain cast lock', unit: 's', min: 0, max: 2 },
      spreadFrac: { v: 0.94, label: 'Landing spread (x circle radius)', unit: 'x', min: 0, max: 1.5 },
      aimEvery: { v: 4, label: 'Every Nth arrow aims at a foe', unit: '', min: 1, max: 50 },
      hitKnockback: { v: 10, label: 'Rain arrow knockback', unit: 'px', min: 0, max: 200 },
    },
  },
};
