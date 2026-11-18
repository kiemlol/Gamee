// Kit tuning, group e (see ./index.js for the format). Filled from the ability kits' former hard-coded numbers.
// Heroes: nive, nyx, coralie (abilities_v8/mage.js); durgan, rurik, hawke (abilities_v8/gunner.js).
export const TUNING_E = {
  nive: {
    trait: {
      glowSpeedMul: { v: 0.92, label: 'Glowing snowball speed mult', unit: 'x', min: 0, max: 3.68 },
      glowHitR: { v: 20, label: 'Glowing snowball hit radius', unit: 'px', min: 0, max: 100 },
      glowKnockback: { v: 70, label: 'Glowing snowball knockback', unit: 'px', min: 0, max: 280 },
      splashFreezeMul: { v: 0.6, label: 'Glowing splash freeze mult', unit: 'x', min: 0, max: 2.4 },
    },
    basic: {
      hitR: { v: 15, label: 'Snowball hit radius', unit: 'px', min: 0, max: 100 },
      knockback: { v: 30, label: 'Snowball knockback', unit: 'px', min: 0, max: 120 },
      splashKnockback: { v: 30, label: 'Snowball splash knockback', unit: 'px', min: 0, max: 120 },
      spreadDeg: { v: 10, label: 'Multishot spread per extra ball', unit: 'deg', min: 0, max: 45 },
    },
    skill: {
      hitPad: { v: 24, label: 'Avalanche extra hit width', unit: 'px', min: 0, max: 100 },
      burstKnockback: { v: 90, label: 'Avalanche burst knockback', unit: 'px', min: 0, max: 360 },
    },
    ult: {
      firstTick: { v: 0.05, label: 'Blizzard first damage tick delay', unit: 's', min: 0, max: 10 },
      firstFlake: { v: 0.25, label: 'Blizzard first snowflake delay', unit: 's', min: 0, max: 10 },
      slowDur: { v: 0.5, label: 'Blizzard slow duration', unit: 's', min: 0, max: 10 },
      flakeScatter: { v: 0.8, label: 'Untargeted flake scatter (x radius)', unit: 'x', min: 0, max: 3.2 },
      flakeKnockback: { v: 40, label: 'Snowflake crash knockback', unit: 'px', min: 0, max: 160 },
    },
  },
  nyx: {
    trait: {
      hexKnockback: { v: 40, label: 'Hex detonation knockback', unit: 'px', min: 0, max: 160 },
    },
    skill: {
      pullStopR: { v: 24, label: 'Orb pull stop distance', unit: 'px', min: 0, max: 100 },
      pullCoreR: { v: 20, label: 'Orb pull core distance', unit: 'px', min: 0, max: 100 },
      firstTick: { v: 0.1, label: 'Orb first damage tick delay', unit: 's', min: 0, max: 10 },
      implodeKnockback: { v: 60, label: 'Orb implosion knockback', unit: 'px', min: 0, max: 240 },
    },
    ult: {
      claimPenalty: { v: 260, label: 'Spirit spread-out target penalty', unit: 'px', min: 0, max: 1040 },
      bossPriority: { v: 120, label: 'Spirit boss/elite target bonus', unit: 'px', min: 0, max: 480 },
      homingAccelV2: { v: 5200, label: 'Spirit homing accel (v2)', unit: 'px/s', min: 0, max: 20800 },
      homingAccel: { v: 2600, label: 'Spirit homing accel', unit: 'px/s', min: 0, max: 10400 },
      diveSpeedMul: { v: 1.25, label: 'Spirit dive speed mult', unit: 'x', min: 0, max: 5 },
      diveReach: { v: 26, label: 'Spirit dive hit reach', unit: 'px', min: 0, max: 104 },
      knockback: { v: 30, label: 'Spirit dive knockback', unit: 'px', min: 0, max: 120 },
      riseDur: { v: 0.35, label: 'Spirit bounce time (no rise stat)', unit: 's', min: 0, max: 10 },
    },
    basic: {
      spreadDeg: { v: 12, label: 'Multishot spread per extra bolt', unit: 'deg', min: 0, max: 48 },
      hitR: { v: 12, label: 'Hex bolt hit radius', unit: 'px', min: 0, max: 100 },
      knockback: { v: 12, label: 'Hex bolt knockback', unit: 'px', min: 0, max: 100 },
    },
  },
  coralie: {
    basic: {
      spreadDeg: { v: 10, label: 'Multishot spread per extra bubble', unit: 'deg', min: 0, max: 45 },
      hitR: { v: 12, label: 'Bubble hit radius', unit: 'px', min: 0, max: 100 },
      knockback: { v: 18, label: 'Bubble knockback', unit: 'px', min: 0, max: 100 },
    },
    skill: {
      hitBack: { v: 30, label: 'Wave hit depth behind crest', unit: 'px', min: 0, max: 120 },
      carryBack: { v: 110, label: 'Wave carry zone behind crest', unit: 'px', min: 0, max: 440 },
      carryFront: { v: 20, label: 'Wave carry zone ahead of crest', unit: 'px', min: 0, max: 100 },
      carryMul: { v: 0.9, label: 'Wave carry speed mult', unit: 'x', min: 0, max: 3.6 },
      carryLead: { v: 18, label: 'Wave carry lead ahead of crest', unit: 'px', min: 0, max: 100 },
    },
    ult: {
      searchPad: { v: 40, label: 'Prison aim snap padding', unit: 'px', min: 0, max: 160 },
      fallbackSearch: { v: 760, label: 'Prison fallback search radius', unit: 'px', min: 0, max: 3040 },
      emptyHold: { v: 0.6, label: 'Prison no-target pop delay', unit: 's', min: 0, max: 10 },
    },
  },
  durgan: {
    basic: {
      pelletsPerProj: { v: 2, label: 'Extra pellets per +1 projectile', unit: '', min: 0, max: 10 },
      spreadPerProj: { v: 0.25, label: 'Spread growth per +1 projectile', unit: 'x', min: 0, max: 2 },
      jitterDeg: { v: 3, label: 'Pellet random aim jitter', unit: 'deg', min: 0, max: 45 },
      speedMin: { v: 0.92, label: 'Pellet min speed mult', unit: 'x', min: 0, max: 3.68 },
      speedVar: { v: 0.16, label: 'Pellet speed random range', unit: 'x', min: 0, max: 2 },
      pelletR: { v: 9, label: 'Pellet hit radius', unit: 'px', min: 0, max: 100 },
    },
    ult: {
      slamDelay: { v: 0.26, label: 'Hop time before the slam', unit: 's', min: 0, max: 10 },
      castLock: { v: 0.3, label: 'Ult cast lock', unit: 's', min: 0, max: 10 },
    },
  },
  rurik: {
    basic: {
      spreadDeg: { v: 8, label: 'Multishot spread per extra shot', unit: 'deg', min: 0, max: 45 },
      hitR: { v: 11, label: 'Rune shot hit radius', unit: 'px', min: 0, max: 100 },
    },
    trait: {
      brandKnockback: { v: 30, label: 'Brand detonation knockback', unit: 'px', min: 0, max: 120 },
      splashMul: { v: 0.5, label: 'Brand splash damage mult', unit: 'x', min: 0, max: 2 },
      splashKnockback: { v: 50, label: 'Brand splash knockback', unit: 'px', min: 0, max: 200 },
    },
    skill: {
      hitR: { v: 15, label: 'Thunder rune hit radius', unit: 'px', min: 0, max: 100 },
      knockback: { v: 70, label: 'Thunder rune knockback', unit: 'px', min: 0, max: 280 },
      chainKnockback: { v: 40, label: 'Chain lightning knockback', unit: 'px', min: 0, max: 160 },
      chainDelay: { v: 0.08, label: 'Delay between chain jumps', unit: 's', min: 0, max: 10 },
      chainFirstDelay: { v: 0.06, label: 'Delay before first chain jump', unit: 's', min: 0, max: 10 },
    },
    ult: {
      landDelay: { v: 0.22, label: 'Rune shell flight time', unit: 's', min: 0, max: 10 },
      pullPad: { v: 30, label: 'Pull/slow radius padding', unit: 'px', min: 0, max: 120 },
      elitePullMul: { v: 0.5, label: 'Pull strength on elites', unit: 'x', min: 0, max: 2 },
      knockback: { v: 70, label: 'Eruption knockback', unit: 'px', min: 0, max: 280 },
      brandStacks: { v: 2, label: 'Brand runes stamped by eruption', unit: '', min: 0, max: 10 },
    },
  },
  hawke: {
    basic: {
      spreadDeg: { v: 5, label: 'Multishot spread per extra bullet', unit: 'deg', min: 0, max: 45 },
      hitR: { v: 10, label: 'Rifle bullet hit radius', unit: 'px', min: 0, max: 100 },
    },
    companion: {
      tossT: { v: 0.3, label: 'Turret toss time', unit: 's', min: 0, max: 10 },
      unfoldT: { v: 0.26, label: 'Turret unfold time', unit: 's', min: 0, max: 10 },
      firstShot: { v: 0.15, label: 'Turret first shot delay', unit: 's', min: 0, max: 10 },
      leashPad: { v: 30, label: 'Turret target keep-range padding', unit: 'px', min: 0, max: 120 },
      boltR: { v: 9, label: 'Turret bolt hit radius', unit: 'px', min: 0, max: 100 },
      boltHoming: { v: 4, label: 'Turret bolt homing strength', unit: '', min: 0, max: 16 },
      boltHomingRange: { v: 300, label: 'Turret bolt homing range', unit: 'px', min: 0, max: 1200 },
      boltRangePad: { v: 140, label: 'Turret bolt extra travel', unit: 'px', min: 0, max: 560 },
      boltKnockback: { v: 12, label: 'Turret bolt knockback', unit: 'px', min: 0, max: 100 },
      droneFirstShot: { v: 0.55, label: 'Drone first shot delay', unit: 's', min: 0, max: 10 },
      droneStagger: { v: 0.5, label: 'Drone fire stagger (x rate)', unit: 'x', min: 0, max: 2 },
      droneLaunch: { v: 0.45, label: 'Drone launch time', unit: 's', min: 0, max: 10 },
      droneKnockback: { v: 18, label: 'Drone laser knockback', unit: 'px', min: 0, max: 100 },
      droneMatePenalty: { v: 2.2, label: 'Drone shared-target penalty', unit: 'x', min: 0, max: 8.8 },
      droneBossPriority: { v: 0.7, label: 'Drone boss/elite priority', unit: 'x', min: 0, max: 2.8 },
      droneCharge: { v: 0.12, label: 'Drone laser charge time', unit: 's', min: 0, max: 10 },
      droneRetry: { v: 0.15, label: 'Drone retarget delay (no target)', unit: 's', min: 0, max: 10 },
    },
  },
};
