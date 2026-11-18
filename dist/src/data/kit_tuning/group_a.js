// Kit tuning, group a (see ./index.js for the format). Filled from the ability kits' former hard-coded numbers.
// Heroes: bram, mira, fen, rosa, yuki, gus (abilities.js), brakka, sera, garrick (abilities_v2.js), sora (abilities_v4.js).
export const TUNING_A = {
  bram: {
    skill: {   // Sunburst Bash
      lungeDur: { v: 0.16, label: 'Shield lunge time', unit: 's', min: 0.05, max: 1 },
      invulnPad: { v: 0.05, label: 'Extra invuln after the lunge', unit: 's', min: 0, max: 10 },
      hitFwdX: { v: 34, label: 'Lunge hit center ahead (x)', unit: 'px', min: 0, max: 136 },
      hitFwdY: { v: 22, label: 'Lunge hit center ahead (y)', unit: 'px', min: 0, max: 88 },
      hitR: { v: 70, label: 'Lunge hit radius', unit: 'px', min: 0, max: 280 },
      lungeKnockback: { v: 90, label: 'Lunge knockback', unit: 'px', min: 0, max: 360 },
      waveSpeed: { v: 1150, label: 'Light wave speed', unit: 'px/s', min: 200, max: 4000 },
    },
    ult: {   // Aegis of Dawn
      tauntR: { v: 480, label: 'Dome taunt radius', unit: 'px', min: 0, max: 1920 },
      tauntDur: { v: 0.6, label: 'Taunt duration per pulse', unit: 's', min: 0, max: 10 },
      pulseKnockback: { v: 40, label: 'Pulse knockback', unit: 'px', min: 0, max: 160 },
      shatterKnockback: { v: 220, label: 'Shatter knockback', unit: 'px', min: 0, max: 880 },
      keepOut: { v: 0.85, label: 'Monsters pushed out to (of radius)', unit: '%', min: 0, max: 1 },
      pushSpeed: { v: 260, label: 'Push-out speed', unit: 'px/s', min: 0, max: 1040 },
    },
  },
  mira: {
    basic: {
      fanDeg: { v: 10, label: 'Multishot spread per bolt', unit: 'deg', min: 0, max: 40 },
      boltR: { v: 12, label: 'Firebolt hit radius', unit: 'px', min: 0, max: 48 },
    },
    skill: {
      life: { v: 1.3, label: 'Fireball max flight time', unit: 's', min: 0, max: 10 },
      ballR: { v: 24, label: 'Fireball hit radius', unit: 'px', min: 0, max: 96 },
      knockback: { v: 90, label: 'Fireball blast knockback', unit: 'px', min: 0, max: 360 },
    },
    ult: {
      reach: { v: 760, label: 'Meteor rain max cast range', unit: 'px', min: 0, max: 3040 },
      snapChance: { v: 0.55, label: 'Meteor snaps onto enemy chance', unit: '%', min: 0, max: 1 },
      knockback: { v: 90, label: 'Meteor knockback', unit: 'px', min: 0, max: 360 },
      burnDps: { v: 4, label: 'Meteor burn dps', unit: 'dmg', min: 0, max: 16 },
      burnDur: { v: 2, label: 'Meteor burn duration', unit: 's', min: 0, max: 10 },
    },
  },
  fen: {
    basic: {
      fanDeg: { v: 8, label: 'Multishot spread per arrow', unit: 'deg', min: 0, max: 32 },
      arrowR: { v: 9, label: 'Arrow hit radius', unit: 'px', min: 0, max: 36 },
      knockback: { v: 14, label: 'Arrow knockback', unit: 'px', min: 0, max: 56 },
    },
    skill: {
      life: { v: 0.75, label: 'Volley arrow flight time', unit: 's', min: 0, max: 10 },
      arrowR: { v: 11, label: 'Volley arrow hit radius', unit: 'px', min: 0, max: 44 },
      knockback: { v: 34, label: 'Volley arrow knockback', unit: 'px', min: 0, max: 136 },
    },
    ult: {
      reach: { v: 800, label: 'Arrow rain max range', unit: 'px', min: 0, max: 3200 },
      fallTime: { v: 0.16, label: 'Arrow fall time before hit', unit: 's', min: 0, max: 10 },
      startDelay: { v: 0.3, label: 'Delay before first arrow', unit: 's', min: 0, max: 10 },
      followRate: { v: 4.5, label: 'Zone follows aim rate', unit: 'x', min: 0, max: 18 },
      snapChance: { v: 0.4, label: 'Arrow snaps onto enemy chance', unit: '%', min: 0, max: 1 },
      knockback: { v: 16, label: 'Rain arrow knockback', unit: 'px', min: 0, max: 64 },
    },
  },
  rosa: {
    basic: {
      fanDeg: { v: 12, label: 'Multishot spread per orb', unit: 'deg', min: 0, max: 48 },
      orbR: { v: 13, label: 'Holy orb hit radius', unit: 'px', min: 0, max: 52 },
    },
    skill: {
      knockback: { v: 70, label: 'Holy burst knockback', unit: 'px', min: 0, max: 280 },
    },
    ult: {
      tick: { v: 0.5, label: 'Sanctuary tick interval', unit: 's', min: 0, max: 10 },
      slowDur: { v: 0.65, label: 'Sanctuary slow duration', unit: 's', min: 0, max: 10 },
    },
  },
  yuki: {
    basic: {
      shardR: { v: 10, label: 'Ice shard hit radius', unit: 'px', min: 0, max: 40 },
    },
    skill: {
      knockback: { v: 30, label: 'Frost nova knockback', unit: 'px', min: 0, max: 120 },
    },
    ult: {
      reach: { v: 760, label: 'Blizzard max cast range', unit: 'px', min: 0, max: 3040 },
      slowDur: { v: 0.5, label: 'Blizzard slow duration', unit: 's', min: 0, max: 10 },
    },
  },
  gus: {
    ult: {
      knockback: { v: 120, label: 'Encore wave knockback', unit: 'px', min: 0, max: 480 },
    },
  },
  brakka: {
    ult: {
      slamKnockback: { v: 150, label: 'Earthsplitter knockback', unit: 'px', min: 0, max: 600 },
      healFirst: { v: 0.4, label: 'Delay before first lifesteal heal', unit: 's', min: 0, max: 10 },
      healEvery: { v: 0.45, label: 'Lifesteal heal interval', unit: 's', min: 0, max: 10 },
      leapLock: { v: 0.12, label: 'Extra lock after leap', unit: 's', min: 0, max: 10 },
    },
    basic: {
      arcCap: { v: 0.9, label: 'Max swing arc (turns)', unit: 'x', min: 0, max: 1 },
      rageRangeMul: { v: 1.06, label: 'Swing range while raging', unit: 'x', min: 0, max: 4.24 },
    },
    skill: {
      firstTick: { v: 0.02, label: 'Delay before first spin hit', unit: 's', min: 0, max: 10 },
      pullPad: { v: 80, label: 'Pull reach beyond spin radius', unit: 'px', min: 0, max: 320 },
      pullMinDist: { v: 85, label: 'No pull closer than', unit: 'px', min: 0, max: 340 },
    },
  },
  sera: {
    skill: {
      knockback: { v: 30, label: 'Inferno eruption knockback', unit: 'px', min: 0, max: 120 },
      eruptBurnDps: { v: 3, label: 'Eruption burn dps', unit: 'dmg', min: 0, max: 12 },
      eruptBurnDur: { v: 1.5, label: 'Eruption burn duration', unit: 's', min: 0, max: 10 },
      lightPad: { v: 50, label: 'Burning ground light reach pad', unit: 'px', min: 0, max: 200 },
      groundTick: { v: 0.25, label: 'Burning ground tick interval', unit: 's', min: 0, max: 10 },
      groundBurnDur: { v: 0.6, label: 'Burning ground burn duration', unit: 's', min: 0, max: 10 },
    },
    basic: {
      fanDeg: { v: 10, label: 'Multishot spread per lance', unit: 'deg', min: 0, max: 40 },
      lanceR: { v: 12, label: 'Flame lance hit radius', unit: 'px', min: 0, max: 48 },
    },
    ult: {
      startOffset: { v: 24, label: 'Phoenix start ahead of hero', unit: 'px', min: 0, max: 96 },
      trailFirstTick: { v: 0.1, label: 'Delay before first trail burn', unit: 's', min: 0, max: 10 },
      knockback: { v: 90, label: 'Phoenix hit knockback', unit: 'px', min: 0, max: 360 },
      healPad: { v: 24, label: 'Ally heal reach beyond width', unit: 'px', min: 0, max: 96 },
      trailTick: { v: 0.25, label: 'Fire trail tick interval', unit: 's', min: 0, max: 10 },
      trailBurnDur: { v: 0.6, label: 'Fire trail burn duration', unit: 's', min: 0, max: 10 },
    },
  },
  garrick: {
    basic: {
      fanDeg: { v: 7, label: 'Multishot spread per bullet', unit: 'deg', min: 0, max: 28 },
      bulletR: { v: 9, label: 'Bullet hit radius', unit: 'px', min: 0, max: 36 },
    },
    skill: {
      pierce: { v: 999, label: 'Piercing shot max pierces', unit: '', min: 0, max: 999 },
      shotR: { v: 22, label: 'Piercing shot hit radius', unit: 'px', min: 0, max: 88 },
    },
    ult: {
      castPad: { v: 0.06, label: 'Extra lock after charge', unit: 's', min: 0, max: 10 },
      invulnPad: { v: 0.3, label: 'Extra invuln after charge', unit: 's', min: 0, max: 10 },
      hitFwdX: { v: 40, label: 'Charge hit center ahead (x)', unit: 'px', min: 0, max: 160 },
      hitFwdY: { v: 24, label: 'Charge hit center ahead (y)', unit: 'px', min: 0, max: 96 },
      hitR: { v: 74, label: 'Charge hit radius', unit: 'px', min: 0, max: 296 },
      knockback: { v: 130, label: 'Charge knockback', unit: 'px', min: 0, max: 520 },
    },
  },
  sora: {
    ult: {
      knockback: { v: 70, label: 'Nova star knockback', unit: 'px', min: 0, max: 280 },
      fieldTick: { v: 0.5, label: 'Starlit field tick interval', unit: 's', min: 0, max: 10 },
      fieldFirstTick: { v: 0.25, label: 'Field first tick delay', unit: 's', min: 0, max: 10 },
      fieldLightPad: { v: 40, label: 'Field light reach pad', unit: 'px', min: 0, max: 160 },
    },
    basic: {
      fanDeg: { v: 10, label: 'Multishot spread per bolt', unit: 'deg', min: 0, max: 40 },
      homingRange: { v: 520, label: 'Star bolt homing range', unit: 'px', min: 0, max: 2080 },
      boltR: { v: 12, label: 'Star bolt hit radius', unit: 'px', min: 0, max: 48 },
    },
    skill: {
      firstStarK: { v: 0.45, label: 'First star at tel x this', unit: 'x', min: 0, max: 4 },
      knockback: { v: 40, label: 'Starfall star knockback', unit: 'px', min: 0, max: 160 },
      fieldTick: { v: 0.5, label: 'Starlit field tick interval', unit: 's', min: 0, max: 10 },
      fieldFirstTick: { v: 0.25, label: 'Field first tick delay', unit: 's', min: 0, max: 10 },
      fieldLightPad: { v: 40, label: 'Field light reach pad', unit: 'px', min: 0, max: 160 },
    },
  },
};
