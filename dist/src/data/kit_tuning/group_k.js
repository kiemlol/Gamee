// Kit tuning, group k (see ./index.js for the format). LU BU (Spearman, Peerless Warlord) - game/abilities_lubu.js.
// The headline numbers live in HEROES.lubu .stats + .trait (data/heroes.js); these are the rest.
export const TUNING_K = {
  lubu: {
    basic: {
      rideKbMul: { v: 1.4, label: 'Mounted sweep knockback mult', unit: 'x', min: 0, max: 5 },
    },
    skill: {
      castLock: { v: 0.25, label: 'Halberd throw cast lock', unit: 's', min: 0, max: 2 },
      minReach: { v: 120, label: 'Halberd throw min distance', unit: 'px', min: 0, max: 600 },
      flightT: { v: 0.36, label: 'Halberd flight time', unit: 's', min: 0.05, max: 2 },
      stickT: { v: 0.45, label: 'Halberd stays in the ground', unit: 's', min: 0, max: 3 },
      returnT: { v: 0.32, label: 'Halberd flies back time', unit: 's', min: 0.05, max: 2 },
      arcH: { v: 120, label: 'Throw arc height (look)', unit: 'px', min: 0, max: 400 },
      propH: { v: 190, label: 'Thrown halberd size (look)', unit: 'px', min: 40, max: 400 },
      knockback: { v: 70, label: 'Shockwave knockback', unit: 'px', min: 0, max: 400 },
      pvpStunMul: { v: 0.6, label: 'PvP: dizzy time on enemy heroes', unit: 'x', min: 0, max: 1 },
      returnDmg: { v: 10, label: 'Returning halberd damage (each foe once)', unit: 'dmg', min: 0, max: 200 },
      returnR: { v: 60, label: 'Returning halberd hit radius', unit: 'px', min: 0, max: 200 },
    },
    ult: {
      castLock: { v: 0.25, label: 'Red Hare mount cast lock', unit: 's', min: 0, max: 2 },
      rideMass: { v: 60, label: 'Min body mass while riding', unit: '', min: 0, max: 240 },
      trampleKnock: { v: 120, label: 'Trample knockback', unit: 'px', min: 0, max: 600 },
      riderTint: { v: 0.16, label: 'Rider red tint while riding (look)', unit: '', min: 0, max: 1 },
      riderGlow: { v: 0.12, label: 'Rider additive glow while riding (look)', unit: '', min: 0, max: 1 },
    },
    trait: {
      pvpFearMul: { v: 0.5, label: 'PvP: fear time on enemy heroes', unit: 'x', min: 0, max: 1 },
      pvpDotMul: { v: 0.5, label: 'PvP: Darkness damage on enemy heroes', unit: 'x', min: 0, max: 2 },
      bossDotMul: { v: 0.5, label: 'Darkness damage on bosses', unit: 'x', min: 0, max: 2 },
      dotTick: { v: 0.5, label: 'Darkness damage tick', unit: 's', min: 0.1, max: 3 },
      fade: { v: 1.2, label: 'Darkness fade out', unit: 's', min: 0.1, max: 5 },
      washAlpha: { v: 0.42, label: 'Dark field opacity (look)', unit: '', min: 0, max: 0.9 },
      wisps: { v: 14, label: 'Drifting black spirits (look)', unit: '', min: 0, max: 60 },
    },
  },
};
