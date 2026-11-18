// Kit tuning, group h (see ./index.js for the format). Filled from the ability kits' former hard-coded numbers.
// Heroes: tobin (+ Clockwork Owl turret), barley (+ Kuri), nils (+ Tofu), oren, aurel, corin, celine.
const PET = (who) => ({
  startCd: { v: 0.6, label: `${who}: first bite delay`, unit: 's', min: 0, max: 5 },
  minHp: { v: 20, label: `${who}: minimum max HP`, unit: '', min: 1, max: 500 },
  calmTime: { v: 3, label: `${who}: no-hit time before regen`, unit: 's', min: 0, max: 15 },
  leash: { v: 900, label: `${who}: teleport-back distance`, unit: 'px', min: 200, max: 3600 },
  retarget: { v: 0.25, label: `${who}: retarget interval`, unit: 's', min: 0.05, max: 3 },
  chaseExtra: { v: 80, label: `${who}: chase range beyond guardR`, unit: 'px', min: 0, max: 400 },
  threatMul: { v: 0.5, label: `${who}: priority x for owner's attackers`, unit: 'x', min: 0, max: 2 },
  chaseSpeedMul: { v: 1.5, label: `${who}: chase speed multiplier`, unit: 'x', min: 0.5, max: 6 },
  biteLock: { v: 0.24, label: `${who}: bite pause`, unit: 's', min: 0, max: 2 },
  biteKnock: { v: 20, label: `${who}: bite knockback`, unit: 'px', min: 0, max: 200 },
});

export const TUNING_H = {
  tobin: {
    basic: {
      fanDeg: { v: 8, label: 'Multi-bolt fan step', unit: 'deg', min: 0, max: 45 },
      knockback: { v: 12, label: 'Normal bolt knockback', unit: 'px', min: 0, max: 200 },
      boltRadius: { v: 11, label: 'Bolt hit radius', unit: 'px', min: 1, max: 60 },
      chargedRadius: { v: 14, label: 'Charged bolt hit radius', unit: 'px', min: 1, max: 60 },
    },
    skill: {
      castDist: { v: 160, label: 'Toss distance without aim point', unit: 'px', min: 0, max: 640 },
      castLock: { v: 0.2, label: 'Toss cast lock', unit: 's', min: 0, max: 2 },
      recastRange: { v: 900, label: 'Overcharge re-cast max distance', unit: 'px', min: 0, max: 3600 },
    },
    ult: {
      startOffset: { v: 30, label: 'Ballista bolt start offset', unit: 'px', min: 0, max: 200 },
      castLock: { v: 0.3, label: 'Ballista cast lock', unit: 's', min: 0, max: 2 },
    },
    companion: {
      tossTime: { v: 0.3, label: 'Owl turret toss flight time', unit: 's', min: 0.05, max: 2 },
      unfoldTime: { v: 0.26, label: 'Owl turret unfold time', unit: 's', min: 0, max: 2 },
      unitRadius: { v: 22, label: 'Owl turret body radius', unit: 'px', min: 5, max: 100 },
      minHp: { v: 10, label: 'Owl turret minimum HP', unit: '', min: 1, max: 500 },
      firstShotDelay: { v: 0.2, label: 'Owl first shot delay', unit: 's', min: 0, max: 3 },
      ocShotDelay: { v: 0.05, label: 'Overcharge: next shot within', unit: 's', min: 0, max: 2 },
      ocPierce: { v: 2, label: 'Overcharge bolt pierce count', unit: '', min: 0, max: 20 },
      rangeBonus: { v: 120, label: 'Owl bolt travel beyond range', unit: 'px', min: 0, max: 600 },
      knockback: { v: 10, label: 'Owl bolt knockback', unit: 'px', min: 0, max: 200 },
      chargedKnock: { v: 60, label: 'Owl charged bolt knockback', unit: 'px', min: 0, max: 300 },
      boltRadius: { v: 11, label: 'Owl bolt hit radius', unit: 'px', min: 1, max: 60 },
      chargedRadius: { v: 14, label: 'Owl charged bolt hit radius', unit: 'px', min: 1, max: 60 },
    },
  },
  barley: {
    skill: {
      castExtra: { v: 0.16, label: 'Smash cast lock after lunge', unit: 's', min: 0, max: 2 },
      invulnExtra: { v: 0.05, label: 'Smash invuln after lunge', unit: 's', min: 0, max: 2 },
      slamFwd: { v: 46, label: 'Slam point ahead (x)', unit: 'px', min: 0, max: 200 },
      slamFwdY: { v: 26, label: 'Slam point ahead (y)', unit: 'px', min: 0, max: 200 },
    },
    ult: {
      castDist: { v: 200, label: 'Feast distance without aim point', unit: 'px', min: 0, max: 800 },
      castLock: { v: 0.35, label: 'Feast cast lock', unit: 's', min: 0, max: 2 },
      fruitJitter: { v: 0.6, label: 'Fruit angle jitter', unit: '', min: 0, max: 6.3 },
      fruitInner: { v: 0.35, label: 'Fruit min radius (x r)', unit: 'x', min: 0, max: 1 },
      fruitSpread: { v: 0.5, label: 'Fruit radius spread (x r)', unit: 'x', min: 0, max: 1 },
      fruitStagger: { v: 0.04, label: 'Fruit launch stagger', unit: 's', min: 0, max: 0.5 },
    },
    companion: PET('Kuri'),
  },
  nils: {
    skill: {
      castLock: { v: 0.25, label: 'Home-run swing cast lock', unit: 's', min: 0, max: 2 },
    },
    ult: {
      castLock: { v: 0.3, label: 'Campfire cast lock', unit: 's', min: 0, max: 2 },
      fireOffset: { v: 40, label: 'Campfire distance in front', unit: 'px', min: 0, max: 300 },
      fireOffsetY: { v: 10, label: 'Campfire y offset', unit: 'px', min: -100, max: 100 },
      firstTick: { v: 0.3, label: 'Campfire first heal tick at', unit: 's', min: 0, max: 5 },
    },
    companion: Object.assign(PET('Tofu'), {
      guardScan: { v: 500, label: 'Tofu guard: foe scan radius', unit: 'px', min: 0, max: 2000 },
      guardOffset: { v: 46, label: 'Tofu guard: stand-in-front distance', unit: 'px', min: 0, max: 200 },
      guardMoveSpeed: { v: 520, label: 'Tofu guard: move speed', unit: 'px/s', min: 0, max: 2080 },
    }),
  },
  oren: {
    basic: {
      openerKnockMul: { v: 2.2, label: 'Opener knockback multiplier', unit: 'x', min: 0, max: 10 },
    },
  },
  aurel: {
    skill: {
      knockback: { v: 0, label: 'Binding Flail knockback', unit: 'px', min: 0, max: 300 },
    },
  },
  corin: {
    ult: {
      linger: { v: 0.5, label: 'Wind haste / speed linger', unit: 's', min: 0, max: 10 },
    },
  },
  celine: {
    skill: {
      hurtBelow: { v: 0.98, label: 'Link: ally counts as hurt below', unit: '%', min: 0, max: 1 },
    },
    ult: {
      linger: { v: 0.2, label: 'Sanctuary linger after leaving', unit: 's', min: 0, max: 10 },
    },
  },
};
