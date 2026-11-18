// Kit tuning, group i (see ./index.js for the format). Filled from the ability kits' former hard-coded numbers.
// MAIN JOB kits: swordman, thief, magefire, mageice, acograce, acoward, archer, merchant (+ chihuahua Lucky / Cola).
const MAGE_BASIC = () => ({
  fanDeg: { v: 10, label: 'Multi-bolt fan per extra bolt', unit: 'deg', min: 0, max: 45 },
  boltRadius: { v: 12, label: 'Bolt hit radius', unit: 'px', min: 1, max: 60 },
});
const MAGE_SKILL = () => ({
  aimDist: { v: 300, label: 'Default aim distance (no aim point)', unit: 'px', min: 0, max: 1200 },
  reachPad: { v: 40, label: 'Target search slack beyond reach', unit: 'px', min: 0, max: 200 },
  castLock: { v: 0.2, label: 'Cast lock time', unit: 's', min: 0, max: 2 },
  jitterX: { v: 10, label: 'Strike landing jitter X', unit: 'px', min: 0, max: 80 },
  jitterY: { v: 6, label: 'Strike landing jitter Y', unit: 'px', min: 0, max: 60 },
  lastKnockback: { v: 50, label: 'Last strike knockback', unit: 'px', min: 0, max: 400 },
});
export const TUNING_I = {
  swordman: {
    ult: {
      castPad: { v: 0.12, label: 'Leap Slam cast lock after landing', unit: 's', min: 0, max: 2 },
    },
  },
  thief: {
    ult: {
      doubleMul: { v: 2, label: 'Frenzy double-hit damage multiplier', unit: 'x', min: 1, max: 5 },
    },
  },
  magefire: {
    basic: MAGE_BASIC(),
    skill: MAGE_SKILL(),
    ult: {
      aimDist: { v: 300, label: 'Default aim distance (no aim point)', unit: 'px', min: 0, max: 1200 },
      castLock: { v: 0.3, label: 'Cast lock time', unit: 's', min: 0, max: 2 },
      fallTime: { v: 0.25, label: 'Meteor fall time after telegraph', unit: 's', min: 0, max: 2 },
      knockback: { v: 40, label: 'Meteor explosion knockback', unit: 'px', min: 0, max: 400 },
    },
  },
  mageice: {
    basic: MAGE_BASIC(),
    skill: MAGE_SKILL(),
    ult: {
      aimDist: { v: 300, label: 'Default aim distance (no aim point)', unit: 'px', min: 0, max: 1200 },
      castLock: { v: 0.3, label: 'Cast lock time', unit: 's', min: 0, max: 2 },
      firstTickFrac: { v: 0.5, label: 'First freeze tick (x tick interval)', unit: 'x', min: 0, max: 1 },
    },
  },
  archer: {
    basic: {
      fanDeg: { v: 8, label: 'Multi-arrow fan per extra arrow', unit: 'deg', min: 0, max: 45 },
      arrowRadius: { v: 9, label: 'Arrow hit radius', unit: 'px', min: 1, max: 60 },
      knockback: { v: 12, label: 'Arrow knockback', unit: 'px', min: 0, max: 200 },
    },
    ult: {
      aimDist: { v: 400, label: 'Default aim distance (no aim point)', unit: 'px', min: 0, max: 1600 },
      castPad: { v: 0.1, label: 'Extra cast lock after last arrow', unit: 's', min: 0, max: 2 },
      dmgMul: { v: 2, label: 'Twin Prism arrow damage multiplier', unit: 'x', min: 0, max: 8 },
      knockback: { v: 30, label: 'Twin Prism arrow knockback', unit: 'px', min: 0, max: 300 },
    },
  },
  merchant: {
    ult: {
      castPad: { v: 0.12, label: 'Coin Crash cast lock after landing', unit: 's', min: 0, max: 2 },
    },
    companion: {
      yipFirst: { v: 2, label: 'Pup first yip delay', unit: 's', min: 0, max: 20 },
      yipRetry: { v: 0.5, label: 'Pup yip retry (no foe in range)', unit: 's', min: 0, max: 10 },
    },
  },
};
