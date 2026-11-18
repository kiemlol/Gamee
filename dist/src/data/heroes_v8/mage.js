// V8 Explore heroes, group "mage" (filled by its owner). Same record shape as src/data/heroes.js HEROES entries.
// Every V8 hero has unlock: 'explore' (recruited through Explore > Bonds at 100%, see src/game/explore_bonds.js).
// MUST NOT import src/data/heroes.js (circular): plain data only.
// Abilities: src/game/abilities_v8/mage.js. Thai: src/i18n/th_v8_mage.js. Traits are implemented inside the ability
// file (they only change these heroes' own hits): Glowing Snowball (nive), Witch's Hex (nyx), Riptide (coralie).
// height = size rule (opaque area of <id>_0 at this height ~= milo_0 at 108): nive 118 (slim chibi, tall pom-pom hat),
// nyx 103 (wide witch hat), coralie 107 (big wavy hair).
export const HEROES_V8_MAGE = {
  // ================================================================== Nova: travelling snow scholar
  nive: {
    id: 'nive', class: 'mage', attackType: 'magic', name: 'Nova', title: 'Snow Scholar', role: 'Ranged Burst / Control',
    unlock: 'explore',
    desc: 'A cheerful travelling scholar in a pom-pom hat, fluffy earmuffs and a scarf longer than most roads. She carries a snowflake spellbook and is searching the whole world for a legendary glowing snowball.',
    trait: { id: 'glowing_snowball', name: 'Glowing Snowball', desc: 'Every 5th snowball is a Glowing Snowball: double damage, a bigger burst (r 120) and a 0.8 s freeze', every: 5, mul: 2, burstR: 120, freeze: 0.8 },
    hp: 105, speed: 255,
    basic: 'nive_basic', skill: 'nive_skill', ult: 'nive_ult',
    basicName: 'Big Snowball', basicDesc: 'Hurls a big snowball: 13 dmg, it bursts on impact (r 60, half damage) and chills the target for 1.2 s.',
    skillName: 'Snowball Avalanche', skillDesc: 'Rolls a giant snowball 640 px forward that grows as it rolls: 30 dmg, knockback and a 1.5 s chill to every monster it runs over, then it bursts (r 160) for 35 dmg and a 1 s freeze.', skillCd: 7,
    ultName: 'Glowing Blizzard', ultDesc: 'A huge storm of glowing snow swirls around Nova for 6 s (r 420) and follows her: 7 dmg every 0.3 s and a 45% slow to monsters inside, and every 0.75 s a glowing snowflake crashes onto a monster (20 dmg, r 60, 0.8 s freeze). The storm counts as light, so allies inside keep their courage.',
    stats: {
      basic: { dmg: 13, rate: 0.5, speed: 880, range: 720, splashR: 60, splash: 0.5, chill: 1.2 },
      skill: { cd: 7, range: 640, speed: 760, r0: 26, r1: 58, dmg: 30, knockback: 120, chill: 1.5, burstR: 160, burstDmg: 35, freeze: 1.0 },
      ult: { dur: 6, r: 420, tick: 0.3, dmg: 7, slow: 0.45, flakeEvery: 0.75, flakeDmg: 20, flakeR: 60, freeze: 0.8, fall: 0.45 },
    },
    muzzle: { x: 0.42, y: 0.5 }, botRange: 420, ultTarget: false,
    windup: { basic: 0.08, skill: 0.16, ult: 0.3 },
    fx: { main: '#9fe8ff', core: '#ffffff', dark: '#3a7ac8', alt: '#fff0a8', snow: '#f4fbff' },
    icons: { skill: 'icons/nive_skill', ult: 'icons/nive_ult' },
    sprite: 'heroes/nive', height: 118, color: '#cfe8ff', lightColor: '#e8f6ff', projColor: '#ffffff',
    voice: { low: 'Healing, please! My notes say I am very hurt.', dread: "It's so dark... a glowing snowball would really help right now.", fear: "I can't see! Not even my own snowflakes!",
      pray: 'Glow, little flag, like the snowball in my stories!', capture: 'Flag captured! Writing that down!', flagLost: 'They took our flag! That was not in my notes!', revive: 'Up you go! The road is long and I need company.',
      downed: 'So cold... so sleepy...', kill: 'Snowed in!', greet: 'Hello, traveller! Have you seen a glowing snowball?',
      avalanche: 'Here comes a big one!', blizzard: 'Snow, shine for me!', glowing: 'It glows! ...Oh, it is just mine.',
      camp: ['Page two hundred: the glowing snowball was last seen near a mountain. Or a muffin. My ink smudged.', 'I have walked through nine winters looking for it. The tenth will be the one!', 'This fire is nice. But have you ever seen snow that glows?'] },
  },
  // ================================================================== Emma: night witch
  nyx: {
    id: 'nyx', class: 'mage', attackType: 'magic', name: 'Emma', title: 'Night Witch', role: 'Ranged Magic / Crowd Control',
    unlock: 'explore',
    desc: 'A proud, sharp-tongued night witch in a cat-eared crescent-moon hat, with a twisted staff of violet witchfire and a crowd of little spirits. The villagers think purple magic means villain. She fights the Gloom anyway, every single night.',
    trait: { id: 'witchs_hex', name: "Witch's Hex", desc: 'Every Hex Bolt curses a monster; the 4th curse detonates: 18 dark dmg around it (r 90) and a 0.4 s stun', stacks: 4, dmg: 18, r: 90, stun: 0.4, dur: 5 },
    hp: 98, speed: 258,
    basic: 'nyx_basic', skill: 'nyx_skill', ult: 'nyx_ult',
    basicName: 'Hex Bolt', basicDesc: 'A glowing purple bolt of witchfire that weaves toward monsters (gentle homing): 10 dmg and 1 curse.',
    skillName: 'Midnight Orb', skillDesc: 'Hurls an orb of night to the aim point (max 560 px). It hovers for 1.6 s, dragging monsters within 200 px toward it and hitting 5 dmg every 0.25 s, then implodes for 34 dmg (r 200) and a 1.2 s stun.', skillCd: 8,
    ultName: 'Spirit Swarm', ultDesc: 'Releases a swarm of 16 colourful spirits that hunt monsters within 900 px of Emma for 6 s: each spirit dives rapidly up to 8 times for 9 dmg (r 85); its last dive bursts in a rainbow flash.',
    stats: {
      basic: { dmg: 10, rate: 0.42, speed: 980, homing: 2.6, range: 780 },
      skill: { cd: 8, reach: 560, flight: 0.45, hover: 1.6, r: 200, pull: 170, tick: 0.25, tickDmg: 5, dmg: 34, stun: 1.2 },
      ult: { count: 16, dur: 6, dives: 8, dmg: 9, hitR: 85, range: 900, speed: 1000, rise: 0.12 },
    },
    muzzle: { x: 0.55, y: 0.48 }, botRange: 430, ultTarget: false,
    windup: { basic: 0.07, skill: 0.16, ult: 0.3 },
    fx: { main: '#b26bff', core: '#f6e8ff', dark: '#2c0f5a', alt: '#ff7ad8', cyan: '#7ae8ff', gold: '#ffd86a', mint: '#8affc8' },
    icons: { skill: 'icons/nyx_skill', ult: 'icons/nyx_ult' },
    sprite: 'heroes/nyx', height: 103, color: '#8a4ad8', lightColor: '#d8b8ff', projColor: '#b26bff',
    voice: { low: 'Heal me! Quickly! Before I get dramatic about it!', dread: 'Darkness? Please. The night and I are old friends.', fear: "I can't see! Who turned off my moon?!",
      pray: 'Rise, flag! The moon commands it! ...I command it.', capture: 'The flag is ours. You may applaud.', flagLost: 'They took our flag?! Someone is getting turned into a toad.', revive: 'Up. Nobody falls on my watch. Not tonight.',
      downed: 'This is... so... undignified...', kill: 'Hexed!', greet: 'Yes, I am a witch. Yes, the purple is on purpose. Hello.',
      orb: 'Fall into the night!', swarm: 'Spirits! Show them how purple shines!',
      camp: ['Purple magic is not evil magic. It is fabulous magic. Big difference.', 'My spirits are telling ghost stories again. They ARE the ghosts.', 'Yes, the hat has cat ears. No, you may not touch them. ...Fine. Once.'] },
  },
  // ================================================================== Mary: sea witch
  coralie: {
    id: 'coralie', class: 'mage', attackType: 'magic', name: 'Mary', title: 'Sea Witch', role: 'Ranged Control / Burst',
    unlock: 'explore',
    desc: 'A playful, theatrical sea witch with ocean-blue hair, seashell clips and a coral staff crowned with a water pearl. She talks to fish, calls everyone darling, and the tides always answer her.',
    trait: { id: 'riptide', name: 'Riptide', desc: 'Her water SOAKS monsters for 3 s: 15% slow, and soaked monsters take +15% damage from Mary', dur: 3, slow: 0.15, bonus: 0.15 },
    hp: 102, speed: 255,
    basic: 'coralie_basic', skill: 'coralie_skill', ult: 'coralie_ult',
    basicName: 'Bubble Shot', basicDesc: 'A glowing water bubble: 12 dmg; it pops in a little splash and soaks the target.',
    skillName: 'Tidal Wave', skillDesc: 'A big wave rushes 660 px forward (width 200): 34 dmg, it sweeps monsters along with it and soaks them.', skillCd: 7,
    ultName: 'Water Prison', ultDesc: 'Traps ONE monster (the one closest to the aim point) in a glowing water bubble for 10 s: it cannot move or attack (bosses are only stunned briefly and stay slowed 50%) and takes 8 dmg every 0.5 s. Then the bubble EXPLODES: 120 dmg + 20% of all damage the prisoner took inside, and 60 dmg to monsters within 220 px.',
    stats: {
      basic: { dmg: 12, rate: 0.45, speed: 900, range: 760, splashR: 40 },
      skill: { cd: 7, range: 660, width: 200, speed: 880, dmg: 34, knockback: 170 },
      ult: { r: 130, search: 420, hold: 10, tick: 0.5, tickDmg: 8, bossStun: 3, bossSlow: 0.5, dmg: 120, store: 0.2, boomR: 220, splash: 60, knockback: 200, flight: 0.3 },
    },
    muzzle: { x: 0.48, y: 0.52 }, botRange: 420, ultTarget: true,
    windup: { basic: 0.07, skill: 0.16, ult: 0.3 },
    fx: { main: '#3fd8ff', core: '#effdff', dark: '#0a4a9a', alt: '#7affe0', foam: '#ffffff', deep: '#1478d0' },
    icons: { skill: 'icons/coralie_skill', ult: 'icons/coralie_ult' },
    sprite: 'heroes/coralie', height: 107, color: '#2f9ad8', lightColor: '#bff4ff', projColor: '#3fd8ff',
    voice: { low: 'Darling, I am drying out! Healing, please!', dread: "It's so dark... like the deep sea, minus the glowing fish.", fear: "I can't see, darling! Somebody light a lighthouse!",
      pray: 'Rise with the tide, little flag!', capture: 'The flag is ours! The sea always wins, darling!', flagLost: 'Our flag! Washed away by rude little monsters!', revive: 'Up you float, darling! Like a bubble!',
      downed: 'Glub... glub...', kill: 'Splash!', greet: 'Hello, darling! Fancy a swim?',
      wave: 'Surf is up, darling!', prison: 'Into the bubble you go, darling!',
      camp: ['I miss the sea. This fire is the exact opposite of the sea.', 'My coral staff hums when the tide comes in. Even this far inland!', 'A fish once told me a joke about water. I did not get it. Fish humour is deep.'] },
  },
};
export const ORDER_V8_MAGE = ['nive', 'nyx', 'coralie'];
