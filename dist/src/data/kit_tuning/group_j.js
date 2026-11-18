// Kit tuning, group j (see ./index.js for the format). STORY heroes (docs/design/story_ch2_ch3.md §3):
// odo (Sergeant Odo, Dowbrook Guard) + nell (Nell, Ridge Scout) - game/abilities_story_heroes.js.
// The doc's headline numbers live in HEROES.odo / HEROES.nell .stats + .trait (data/heroes.js); these are the rest.
export const TUNING_J = {
  odo: {
    basic: {
      fxLife: { v: 0.2, label: 'Guard Thrust light lance time', unit: 's', min: 0.05, max: 1 },
    },
    skill: {
      turnRate: { v: 9, label: 'Bulwark: wall turn speed (follows aim, rad/s)', unit: '', min: 0, max: 40 },
      blockPad: { v: 24, label: 'Bulwark: extra block reach for shots', unit: 'px', min: 0, max: 120 },
      recastLock: { v: 0.25, label: 'Bulwark: re-cast (bash early) allowed after', unit: 's', min: 0, max: 3 },
      wallH: { v: 96, label: 'Bulwark: wall height (look)', unit: 'px', min: 20, max: 300 },
      lungeDur: { v: 0.16, label: 'Shield Bash dash time', unit: 's', min: 0.05, max: 1 },
      invulnPad: { v: 0.05, label: 'Shield Bash invuln after the dash', unit: 's', min: 0, max: 1 },
      hitFwd: { v: 40, label: 'Shield Bash hit circle ahead', unit: 'px', min: 0, max: 200 },
    },
    ult: {
      pullTime: { v: 0.3, label: 'For Dowbrook!: pull time', unit: 's', min: 0.05, max: 2 },
      pullMinDist: { v: 70, label: 'For Dowbrook!: pull stops this close', unit: 'px', min: 0, max: 300 },
    },
  },
  nell: {
    basic: {
      fanDeg: { v: 8, label: 'Multi-pebble fan step', unit: 'deg', min: 0, max: 45 },
      radius: { v: 10, label: 'Pebble hit radius', unit: 'px', min: 1, max: 60 },
    },
    skill: {
      castLock: { v: 0.18, label: 'Glowberry Volley cast lock', unit: 's', min: 0, max: 2 },
      radius: { v: 13, label: 'Berry hit radius', unit: 'px', min: 1, max: 60 },
      homingRange: { v: 520, label: 'Berry homing range', unit: 'px', min: 0, max: 2000 },
      stagger: { v: 0.03, label: 'Berry launch stagger', unit: 's', min: 0, max: 0.5 },
      knockback: { v: 30, label: 'Berry knockback', unit: 'px', min: 0, max: 300 },
    },
    ult: {
      castLock: { v: 0.3, label: 'Picnic Basket cast lock', unit: 's', min: 0, max: 2 },
      flight: { v: 0.45, label: 'Basket flight time', unit: 's', min: 0.05, max: 2 },
      lureEvery: { v: 0.25, label: 'Lure / slow refresh interval', unit: 's', min: 0.05, max: 2 },
      knockback: { v: 120, label: 'Fruit Fireworks knockback', unit: 'px', min: 0, max: 600 },
    },
    trait: {
      duoDmg: { v: 0.1, label: 'Dowbrook Duo: +dmg vs monsters Odo taunted', unit: '%', min: 0, max: 1 },
      duoStun: { v: 0.2, label: 'Dowbrook Duo: +Startle stun on them', unit: 's', min: 0, max: 3 },
    },
  },
};
