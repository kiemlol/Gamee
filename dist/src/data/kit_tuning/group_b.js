// Kit tuning, group b (see ./index.js for the format). Filled from the ability kits' former hard-coded numbers.
export const TUNING_B = {
  milo: {
    basic: {
      coinRadius: { v: 10, label: 'Coin hit radius', unit: 'px', min: 0, max: 60 },
      spreadDeg: { v: 9, label: 'Multishot coin spread', unit: 'deg', min: 0, max: 45 },
    },
    skill: {
      aimClusterMul: { v: 0.8, label: 'Auto-aim cluster radius (x burst r)', unit: 'x', min: 0, max: 4 },
    },
    ult: {
      dropT: { v: 0.38, label: 'Coin fall time (telegraph to hit)', unit: 's', min: 0, max: 3 },
      jitterX: { v: 18, label: 'Coin snap jitter X', unit: 'px', min: 0, max: 100 },
      jitterY: { v: 12, label: 'Coin snap jitter Y', unit: 'px', min: 0, max: 100 },
      knockback: { v: 25, label: 'Coin knockback', unit: 'px', min: 0, max: 200 },
      buffTick: { v: 0.25, label: 'Zone buff refresh interval', unit: 's', min: 0.05, max: 2 },
    },
    companion: {
      firstCdMin: { v: 0.6, label: 'Pip first shot delay (min)', unit: 's', min: 0, max: 5 },
      firstCdRand: { v: 0.4, label: 'Pip first shot delay (random add)', unit: 's', min: 0, max: 5 },
      windupT: { v: 0.12, label: 'Pip shot windup', unit: 's', min: 0, max: 2 },
      rescanT: { v: 0.2, label: 'Pip retarget delay (no target)', unit: 's', min: 0.02, max: 2 },
      focusPref: { v: 0.6, label: "Pip focus on Milo's target (dist² x)", unit: 'x', min: 0, max: 1 },
      pelletRadius: { v: 9, label: 'Pip pellet hit radius', unit: 'px', min: 0, max: 50 },
      homing: { v: 5, label: 'Pip pellet homing strength', unit: '', min: 0, max: 30 },
      homingRange: { v: 360, label: 'Pip pellet homing range', unit: 'px', min: 0, max: 1500 },
      rangePad: { v: 120, label: 'Pip pellet extra travel', unit: 'px', min: 0, max: 600 },
    },
  },
  rei: {
    skill: {
      searchPad: { v: 90, label: 'Dash target search beyond dist', unit: 'px', min: 0, max: 400 },
      angleWeight: { v: 1.6, label: 'Target pick: angle weight', unit: 'x', min: 0, max: 10 },
      elitePref: { v: 0.8, label: 'Target pick: boss/elite score x', unit: 'x', min: 0, max: 2 },
      coneRad: { v: 0.9, label: 'Target cone half-angle (rad)', unit: '', min: 0, max: 3.15 },
      fallbackMul: { v: 0.7, label: 'Fallback nearest-target range x', unit: 'x', min: 0, max: 3 },
      stopGap: { v: 30, label: 'Dash stop gap before target', unit: 'px', min: 0, max: 200 },
      minDashT: { v: 0.05, label: 'Minimum dash time', unit: 's', min: 0, max: 1 },
      dashTPad: { v: 0.25, label: 'Dash time padding (x dashT)', unit: 'x', min: 0, max: 2 },
      iframePad: { v: 0.1, label: 'Extra i-frames after dash', unit: 's', min: 0, max: 2 },
      knockback1: { v: 40, label: 'Strike 1 knockback', unit: 'px', min: 0, max: 400 },
      knockback2: { v: 120, label: 'Strike 2 knockback', unit: 'px', min: 0, max: 500 },
    },
  },
  thorgar: {
    basic: {
      spreadDeg: { v: 8, label: 'Multishot cannonball spread', unit: 'deg', min: 0, max: 45 },
      ballRadius: { v: 13, label: 'Cannonball hit radius', unit: 'px', min: 0, max: 60 },
      splashKb: { v: 50, label: 'Splash knockback', unit: 'px', min: 0, max: 300 },
    },
    skill: {
      ballRadius: { v: 13, label: 'Double Tap ball hit radius', unit: 'px', min: 0, max: 60 },
      splashKb: { v: 50, label: 'Double Tap splash knockback', unit: 'px', min: 0, max: 300 },
    },
    ult: {
      aimClusterMul: { v: 0.8, label: 'Auto-aim cluster radius (x keg r)', unit: 'x', min: 0, max: 4 },
      fireFirstTick: { v: 0.25, label: 'Burning ground first tick delay', unit: 's', min: 0, max: 3 },
      fireTick: { v: 0.5, label: 'Burning ground tick interval', unit: 's', min: 0.05, max: 3 },
    },
  },
  liubei: {
    skill: {
      waveOffX: { v: 30, label: 'Wave spawn offset forward (X)', unit: 'px', min: 0, max: 200 },
      waveOffY: { v: 22, label: 'Wave spawn offset forward (Y)', unit: 'px', min: 0, max: 200 },
      castPad: { v: 0.08, label: 'Cast lock padding', unit: 's', min: 0, max: 1 },
    },
    ult: {
      bannerOff: { v: 26, label: 'Banner/aura offset behind him', unit: 'px', min: 0, max: 200 },
    },
    trait: {
      regenTick: { v: 0.5, label: 'Attack-speed aura tick interval', unit: 's', min: 0.05, max: 5 },
    },
  },
  guanyu: {
    skill: {
      waveOffX: { v: 30, label: 'Dragon spawn offset forward (X)', unit: 'px', min: 0, max: 200 },
      waveOffY: { v: 22, label: 'Dragon spawn offset forward (Y)', unit: 'px', min: 0, max: 200 },
    },
  },
  zhangfei: {
    skill: {
      waveOffX: { v: 30, label: 'Serpent spawn offset forward (X)', unit: 'px', min: 0, max: 200 },
      waveOffY: { v: 22, label: 'Serpent spawn offset forward (Y)', unit: 'px', min: 0, max: 200 },
    },
    ult: {
      lifesteal: { v: 0, label: 'Fury lifesteal', unit: '%', min: 0, max: 1 },
      firstSlashT: { v: 0.15, label: 'First frenzy slash delay', unit: 's', min: 0, max: 2 },
    },
  },
};
