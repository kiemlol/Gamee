// Kit tuning, group d (see ./index.js for the format). Filled from the ability kits' former hard-coded numbers.
// Kits: game/abilities_v8/sword.js (rook, sylas, hrolf, morgash), game/abilities_v8/nature.js (briar, celeste).
export const TUNING_D = {
  rook: {
    skill: {
      castPad: { v: 0.14, label: 'Rush cast lock after dash', unit: 's', min: 0, max: 2 },
      invulnPad: { v: 0.08, label: 'Rush invuln after dash', unit: 's', min: 0, max: 2 },
      rushKnockback: { v: 90, label: 'Rush hit knockback', unit: 'px', min: 0, max: 400 },
    },
    ult: {
      castRange: { v: 760, label: 'Broadside max cast range', unit: 'px', min: 0, max: 3000 },
      snapChance: { v: 0.6, label: 'Cannonball snaps to monster chance', unit: '%', min: 0, max: 1 },
      ballStagger: { v: 0.06, label: 'Cannonball landing stagger', unit: 's', min: 0, max: 1 },
    },
    trait: {
      bulletKnockback: { v: 60, label: 'Flintlock bullet knockback', unit: 'px', min: 0, max: 400 },
      bulletRadius: { v: 10, label: 'Flintlock bullet hit radius', unit: 'px', min: 1, max: 60 },
    },
  },
  sylas: {
    ult: {
      bloomFirst: { v: 0.25, label: 'Flower trail first heal delay', unit: 's', min: 0, max: 10 },
      bloomTick: { v: 0.5, label: 'Flower trail heal interval', unit: 's', min: 0.05, max: 10 },
      bloomDelay: { v: 0.1, label: 'Flower trail heal start time', unit: 's', min: 0, max: 10 },
      bloomHealW: { v: 0.6, label: 'Trail heal width (x bloomW)', unit: 'x', min: 0, max: 3 },
    },
  },
  hrolf: {
    skill: {
      catchR: { v: 26, label: 'Axe catch radius', unit: 'px', min: 0, max: 200 },
      returnMaxT: { v: 2.5, label: 'Axe max return time', unit: 's', min: 0, max: 10 },
      returnKbMul: { v: 0.6, label: 'Return hit knockback (x)', unit: 'x', min: 0, max: 4 },
    },
    ult: {
      waveKnockback: { v: 110, label: 'Shockwave knockback', unit: 'px', min: 0, max: 500 },
      boltRangeMul: { v: 1.5, label: 'Lightning target range (x r)', unit: 'x', min: 0, max: 6 },
      boltGap: { v: 0.09, label: 'Delay between lightning bolts', unit: 's', min: 0, max: 2 },
      tailT: { v: 0.8, label: 'Ult time after last wave', unit: 's', min: 0, max: 10 },
    },
  },
  morgash: {
    skill: {
      snapR: { v: 180, label: 'Step target search radius', unit: 'px', min: 0, max: 800 },
      snapExtra: { v: 160, label: 'Step extra reach to target', unit: 'px', min: 0, max: 800 },
      invulnDur: { v: 0.3, label: 'Invuln after step', unit: 's', min: 0, max: 10 },
      knockback: { v: 80, label: 'X-slash knockback', unit: 'px', min: 0, max: 400 },
      cloneKnockback: { v: 70, label: 'Shadow burst knockback', unit: 'px', min: 0, max: 400 },
    },
    ult: {
      castRange: { v: 760, label: 'Eclipse max cast range', unit: 'px', min: 0, max: 3000 },
      slowTick: { v: 0.25, label: 'Void slow refresh interval', unit: 's', min: 0.05, max: 10 },
      slowDur: { v: 0.4, label: 'Void slow duration per tick', unit: 's', min: 0, max: 10 },
      slashKnockback: { v: 40, label: 'Phantom slash knockback', unit: 'px', min: 0, max: 400 },
    },
  },
  celeste: {
    basic: {
      spreadDeg: { v: 12, label: 'Multi-shot spread per bolt', unit: 'deg', min: 0, max: 90 },
      boltRadius: { v: 12, label: 'Firefly bolt hit radius', unit: 'px', min: 1, max: 60 },
    },
    ult: {
      knockback: { v: 18, label: 'Dive hit knockback', unit: 'px', min: 0, max: 400 },
      diveT: { v: 0.24, label: 'Firefly dive duration', unit: 's', min: 0, max: 2 },
      hitDelay: { v: 0.04, label: 'Hit delay after dive lands', unit: 's', min: 0, max: 2 },
    },
    companion: {
      firstCd: { v: 1.2, label: 'Firefly first heal delay', unit: 's', min: 0, max: 10 },
      flySpeed: { v: 640, label: 'Firefly fly speed', unit: 'px/s', min: 50, max: 3000 },
      retryCd: { v: 0.35, label: 'Firefly retry when no target', unit: 's', min: 0.05, max: 10 },
    },
  },
  briar: {
    basic: {
      spreadDeg: { v: 10, label: 'Multi-shot spread per seed', unit: 'deg', min: 0, max: 90 },
      boltRadius: { v: 11, label: 'Seed bolt hit radius', unit: 'px', min: 1, max: 60 },
    },
    skill: {
      landRecover: { v: 0.32, label: 'Bear recovery after slam', unit: 's', min: 0, max: 5 },
      leapAtkCd: { v: 0.15, label: 'Bear first swipe after slam', unit: 's', min: 0, max: 5 },
    },
    ult: {
      slowDur: { v: 0.7, label: 'Root tick slow duration', unit: 's', min: 0, max: 10 },
    },
    companion: {
      riseT: { v: 0.85, label: 'Bear spawn rise time', unit: 's', min: 0.05, max: 10 },
      firstCd: { v: 0.9, label: 'Bear first swipe delay', unit: 's', min: 0, max: 10 },
      retargetT: { v: 0.25, label: 'Bear retarget interval', unit: 's', min: 0.05, max: 5 },
      engageMul: { v: 0.72, label: 'Swipe engage dist (x range)', unit: 'x', min: 0.1, max: 3 },
      guardR: { v: 900, label: 'Guard: monster search radius', unit: 'px', min: 0, max: 3000 },
      blinkDist: { v: 1150, label: 'Teleport back when this far', unit: 'px', min: 100, max: 5000 },
      leashPad: { v: 60, label: 'Keep target leash padding', unit: 'px', min: 0, max: 500 },
      frenzyNearMul: { v: 1.4, label: 'Frenzy near-pick range (x)', unit: 'x', min: 0, max: 5 },
      downedGuardR: { v: 300, label: 'Guard radius owner downed', unit: 'px', min: 0, max: 2000 },
      fastMul: { v: 1.75, label: 'Catch-up speed (x)', unit: 'x', min: 0.1, max: 5 },
      frenzySpeedMul: { v: 1.15, label: 'Frenzy move speed (x)', unit: 'x', min: 0.1, max: 5 },
      windupT: { v: 0.26, label: 'Swipe windup', unit: 's', min: 0, max: 3 },
      maulWindupT: { v: 0.36, label: 'Maul windup', unit: 's', min: 0, max: 3 },
      aspdCap: { v: 1.7, label: 'Windup attack-speed cap', unit: 'x', min: 1, max: 10 },
      swipeRecover: { v: 0.26, label: 'Recovery after swipe', unit: 's', min: 0, max: 3 },
      maulRangeMul: { v: 1.2, label: 'Maul range (x)', unit: 'x', min: 0.1, max: 5 },
      maulKbMul: { v: 1.6, label: 'Maul knockback (x)', unit: 'x', min: 0, max: 6 },
    },
  },
};
