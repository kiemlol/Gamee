// V8 Explore heroes, group "thief" (filled by its owner). Same record shape as src/data/heroes.js HEROES entries.
// Every V8 hero has unlock: 'explore' (recruited through Explore > Bonds at 100%, see src/game/explore_bonds.js).
// MUST NOT import src/data/heroes.js (circular): plain data only.
// Class: every hero here is a Thief EXCEPT Hana (acolyte) and Mei (swordman, melee twin swords, 2026-10-18) - the file is a group, not the class.
// Abilities: src/game/abilities_v8/thief.js (traits live there too: every hit of these heroes goes through its hurt()
// wrapper). Thai: src/i18n/th_v8_thief.js. Art: assets/img/heroes/<id>_0..3 (copied from Sakura costumes
// heroes/skins/rei_<skin>_0..3), icons/<id>_skill|_ult. height = size rule (opaque area of <id>_0 at that content
// height vs milo_0 at 108: jinx 1.00, vesper 1.01, kit 1.00, hana 1.00, mei 1.00, zahra 1.00).
// Extra voice keys (ability shouts): jinx.poison/finale, vesper.stake/dawn, kit.grab/heist, hana.fan/garden,
// mei.dive/flock, zahra.mirage/sun.

const THIEF = 'thief';

export const HEROES_V8_THIEF = {
  // ------------------------------------------------------------------ Alex: ranged trickster, poison DoT
  jinx: {
    id: 'jinx', class: THIEF, attackType: 'ranged', name: 'Alex', title: 'Jester', role: 'Ranged Trickster / Poison',
    unlock: 'explore',
    desc: 'A giggling court jester in a purple-and-gold harlequin suit and a jingling bell cap. Throws trick cards for fun and poison-coated cards for "fun".',
    trait: { id: 'toxic_humor', name: 'Toxic Humor', desc: '+20% damage to poisoned monsters', vsPoison: 0.2 },
    hp: 105, speed: 275,
    basic: 'jinx_basic', skill: 'jinx_skill', ult: 'jinx_ult',
    basicName: 'Trick Cards', basicDesc: 'Flicks a spinning glowing playing card: 10 dmg, pierces 1 monster.',
    skillName: 'Poison Card Fan', skillDesc: 'Throws a fan of 5 poison-coated cards (50°): 14 dmg each + Poison (6 dmg/s for 4 s, stacks 3 times).', skillCd: 6,
    ultName: 'Grand Finale', ultDesc: 'A giant jack-in-the-box pops open at the aim point: a cyclone of glowing cards spins for 3.5 s (r 250): 8 dmg every 0.5 s, pulls monsters in and poisons them once. Ends with a confetti firework: 55 dmg + 1 s stun.',
    stats: {
      basic: { dmg: 10, rate: 0.36, speed: 1100, range: 760, pierce: 1 },
      skill: { cd: 6, count: 5, spread: 50, dmg: 14, speed: 1000, range: 640, poisonDps: 6, poisonDur: 4, maxStacks: 3 },
      ult: { r: 250, pop: 0.45, dur: 3.5, tick: 0.5, dmg: 8, pull: 70, finaleR: 280, finaleDmg: 55, stun: 1.0 },
    },
    muzzle: { x: 0.44, y: 0.5 }, botRange: 400, ultTarget: true,
    windup: { basic: 0.06, skill: 0.12, ult: 0.26 },
    fx: { main: '#c45cff', core: '#fff4ff', dark: '#3a1258', alt: '#7dff4a', gold: '#ffd23a', red: '#ff4a6a' },
    icons: { skill: 'icons/jinx_skill', ult: 'icons/jinx_ult' },
    sprite: 'heroes/jinx', height: 108, color: '#9a4ad8', lightColor: '#e8c8ff', projColor: '#c45cff',
    voice: { low: 'Ouch! Not funny! Healer, please!', dread: "It's so dark... perfect for a surprise! Hee hee... hee?", fear: "Who blew out the lights? That's MY trick!",
      pray: 'Rise, little flag! Take a bow!', capture: 'Ta-da! The flag appears!', flagLost: 'Hey! Stealing the show is MY job!', revive: 'Up you pop! The show goes on!',
      downed: 'Worst... audience... ever...', kill: 'Ta-da!', greet: 'Pick a card, any card!', poison: 'A little sting for luck!', finale: 'And now... the GRAND FINALE!',
      camp: ['Pick a card! ...No, not that one. That one bites.', 'My bells jingle when I sneak. I am working on it.', 'Laughter is the best medicine. Poison is the second best.'] },
  },
  // ------------------------------------------------------------------ Vesper: long-range hunter, pierce + pin, holy cross
  vesper: {
    id: 'vesper', class: THIEF, attackType: 'ranged', name: 'Vesper', title: 'Vampire Hunter', role: 'Ranged Hunter / Pick-off',
    unlock: 'explore',
    desc: 'A grim hunter in a long black coat with a wrist crossbow and a belt of silver stakes. Has hunted every creature of the night. Keeps a list.',
    trait: { id: 'monster_hunter', name: 'Monster Hunter', desc: '+25% damage to elite monsters and bosses', vsBig: 0.25 },
    hp: 110, speed: 265,
    basic: 'vesper_basic', skill: 'vesper_skill', ult: 'vesper_ult',
    basicName: 'Wrist Crossbow', basicDesc: 'A fast silver bolt: 13 dmg, long range.',
    skillName: 'Silver Stake', skillDesc: 'Hops back 130 px and fires a heavy silver stake that pierces every monster in a line (820 px): 40 dmg. The first monster hit is pinned (stun 1.4 s).', skillCd: 7,
    ultName: 'Silver Dawn', ultDesc: 'Brands a giant silver cross on the ground at the aim point: 16 silver stakes rain along its arms (22 dmg each), then it erupts into a pillar of dawn light: 80 dmg (r 260) + 1 s stun.',
    stats: {
      basic: { dmg: 13, rate: 0.42, speed: 1500, range: 900 },
      skill: { cd: 7, hop: 130, hopT: 0.18, dmg: 40, speed: 1700, range: 820, width: 70, stun: 1.4, knockback: 60 },
      ult: { arm: 300, r: 260, stakes: 16, rain: 1.0, drop: 0.32, stakeR: 70, stakeDmg: 22, dmg: 80, stun: 1.0, glow: 1.6 },
    },
    muzzle: { x: 0.46, y: 0.52 }, botRange: 480, ultTarget: true,
    windup: { basic: 0.07, skill: 0.12, ult: 0.28 },
    fx: { main: '#dfe8ff', core: '#ffffff', dark: '#3a0e1c', alt: '#ff3a5a', holy: '#fff0b0' },
    icons: { skill: 'icons/vesper_skill', ult: 'icons/vesper_ult' },
    sprite: 'heroes/vesper', height: 113, color: '#5a5a78', lightColor: '#e8ecff', projColor: '#e8f0ff',
    voice: { low: 'Bitten. Not turned. Yet. Healer.', dread: 'Darkness. This is where they live.', fear: "Can't see. They can. Stay close.",
      pray: 'Raise it. Light keeps them away.', capture: 'Flag secured. One more light against the night.', flagLost: 'They took the flag. Add it to the list.', revive: 'Up. The hunt is not over.',
      downed: 'Should have... brought more stakes...', kill: 'One less.', greet: 'Evening. Mind the garlic.', stake: 'Hold still.', dawn: 'Let the dawn judge you!',
      camp: ['Silver, stakes, garlic, holy water. And a sandwich. Never forget the sandwich.', 'I keep a list of everything I hunted. The list is long.', 'Firelight is good. Sunlight is better.'] },
  },
  // ------------------------------------------------------------------ Kitty: melee burst, steals coins (stacking damage)
  kit: {
    id: 'kit', class: THIEF, attackType: 'melee', name: 'Kitty', title: 'Gold Thief', role: 'Melee Burst / Snowball',
    unlock: 'explore',
    desc: 'A cocky white-haired jewel thief girl in a frost-blue cap with a pair of jeweled daggers. Can steal the gold teeth out of a monster without it noticing. Usually.',
    trait: { id: 'pickpocket', name: 'Pickpocket', desc: "Each hit has a 15% chance to steal a coin: +4% damage per coin for 8 s (max 6 coins)", chance: 0.15, per: 0.04, max: 6, dur: 8 },
    hp: 115, speed: 290,
    basic: 'kit_basic', skill: 'kit_skill', ult: 'kit_ult',
    basicName: 'Jeweled Daggers', basicDesc: 'A 3-hit combo: two quick stabs (90°, 105 px, 9 dmg), then a spinning slash all around (r 120, 14 dmg).',
    skillName: 'Smash & Grab', skillDesc: 'Dashes 300 px straight through monsters, slashing each one (28 dmg) and stealing a coin from every one of them.', skillCd: 6,
    ultName: 'Grand Heist', ultDesc: 'Vanishes in gold glitter and blinks between monsters within 450 px: 10 strikes in 1.6 s (24 dmg each, stealing a coin each). Finale JACKPOT burst (r 220): 50 dmg + 6 per coin held.',
    stats: {
      basic: { dmg: 9, spinDmg: 14, rate: 0.28, arc: 90, range: 105, spinR: 120, knockback: 20 },
      skill: { cd: 6, dist: 300, dashT: 0.2, width: 110, dmg: 28, knockback: 70 },
      ult: { r: 450, strikes: 10, dur: 1.6, dmg: 24, burstR: 220, burstDmg: 50, perCoin: 6, knockback: 160 },
    },
    muzzle: { x: 0.38, y: 0.46 }, botRange: 70, ultTarget: false,
    windup: { basic: 0.045, skill: 0.08, ult: 0.2 },
    fx: { main: '#ffd23a', core: '#fffbe0', dark: '#7a4a0a', alt: '#3ad8c8', ruby: '#ff3a6a' },
    icons: { skill: 'icons/kit_skill', ult: 'icons/kit_ult' },
    sprite: 'heroes/kit', height: 114, color: '#e0b030', lightColor: '#fff0b0', projColor: '#ffd23a',
    voice: { low: "Patch me up! I'll pay you back! ...With your own coin.", dread: 'Dark is good for business. Too dark is bad for business.', fear: "Can't see! Who's got my purse?! Oh. Me.",
      pray: 'Up goes the flag! Nobody steal it. Except me.', capture: 'Flag acquired! Finders keepers!', flagLost: 'Hey! Thief! ...Takes one to know one.', revive: 'Up! You still owe me five coins!',
      downed: 'Spent... my last... coin...', kill: 'Mine now!', greet: 'Nice boots. Are they for sale? Are they guarded?', grab: 'Smash and grab!', heist: 'Time for the heist of the century!',
      camp: ['I only steal from monsters. And from Milo. Milo started it.', 'Count your coins. ...Now count them again.', 'Every lock has a weak spot. So does every monster.'] },
  },
  // ------------------------------------------------------------------ Hana: boomerang fans, heals, lantern zone
  hana: {
    id: 'hana', class: 'acolyte', attackType: 'ranged', name: 'Hana', title: 'Tea House Girl', role: 'Mid-range / Support',
    unlock: 'explore',
    desc: 'A gentle tea house girl in a green-cream kimono with a neat flower bun. Serves tea with a smile and steel fans with a sharper one.',
    trait: { id: 'warm_hospitality', name: 'Warm Hospitality', desc: 'Allies healed by Hana also gain +15% attack speed for 4 s', aspd: 0.15, dur: 4 },
    hp: 120, speed: 270,
    basic: 'hana_basic', skill: 'hana_skill', ult: 'hana_ult',
    basicName: 'Steel Fan', basicDesc: 'Throws a spinning steel fan that flies 380 px and comes back: 9 dmg on the way out and 9 on the way back, piercing.',
    skillName: 'Fan Dance', skillDesc: 'Twirls both fans: a gust of tea leaves all around (r 210) deals 26 dmg and knocks monsters back; Hana and allies within 280 px heal 12 HP.', skillCd: 7,
    ultName: 'Lantern Tea Garden', ultDesc: 'A ring of glowing paper lanterns blooms around Hana (r 320) for 5 s: tea-leaf blades deal 6 dmg every 0.3 s and slow monsters 30%; allies inside heal 3% max HP per second. Counts as light. Ends with a gust: 40 dmg.',
    stats: {
      basic: { dmg: 9, rate: 0.48, speed: 900, range: 380, back: 1.1 },
      skill: { cd: 7, r: 210, dmg: 26, knockback: 150, healR: 280, heal: 12 },
      ult: { r: 320, dur: 5, tick: 0.3, dmg: 6, slow: 0.3, hps: 0.03, endDmg: 40, knockback: 120 },
    },
    muzzle: { x: 0.42, y: 0.5 }, botRange: 260, ultTarget: false,
    windup: { basic: 0.07, skill: 0.12, ult: 0.28 },
    fx: { main: '#8fe07a', core: '#fffbe8', dark: '#2f5a2a', alt: '#ffcf7a', pink: '#ff9ab8', red: '#ff6a4a' },
    icons: { skill: 'icons/hana_skill', ult: 'icons/hana_ult' },
    sprite: 'heroes/hana', height: 108, color: '#7ab86a', lightColor: '#fff0c8', projColor: '#dfe8e0',
    voice: { low: 'Excuse me... might I trouble someone for a little healing?', dread: 'So dark... shall I light a lantern?', fear: "I can't see my own teacup...",
      pray: 'Please rise, little flag. Gently now.', capture: 'The flag is up. Shall we celebrate with tea?', flagLost: 'Oh dear, our flag! That was very rude of them.', revive: 'Please get up. The tea is getting cold.',
      downed: 'I... spilled the tea...', kill: 'Thank you for visiting.', greet: 'Welcome! Please, sit down. Tea?', fan: 'Please step back!', garden: 'Welcome to my tea garden!',
      camp: ['Green tea, with one leaf standing up. That means good luck.', 'A fan cools you in summer and protects you in battle.', 'Everyone looks kinder by lantern light.'] },
  },
  // ------------------------------------------------------------------ Mei: dart skirmisher, dive, swallow flock
  mei: {
    // 2026-10-18: class Thief -> SWORDMAN (user request; twin short swords). Later the same day the basic attack became
    // melee too (Jade Darts -> Jade Swallow Blades, attackType 'melee'): bot role 'assassin', no red-zone ranged bonus.
    // Skill (Swallow Dive, ring of darts) and ult (Thousand Swallows) are unchanged.
    id: 'mei', class: 'swordman', attackType: 'melee', name: 'Mei', title: 'Jade Swallow', role: 'Mobile Skirmisher',
    unlock: 'explore',
    desc: 'A quick, cheerful girl with twin buns and a green-gold tunic. Darts in and out with twin jade short swords as fast as a swallow, and never stays in one place for long.',
    trait: { id: 'swallows_eye', name: "Swallow's Eye", desc: 'Blade strikes and darts have +12% crit chance; a critical blade strike sends a jade feather cut to one more monster within 150 px', crit: 0.12, bounceR: 150 },
    hp: 115, speed: 285,   // 105 while she threw darts; +10 for melee (Rei / Kitty level)
    basic: 'mei_basic', skill: 'mei_skill', ult: 'mei_ult',
    basicName: 'Jade Swallow Blades', basicDesc: 'A fast twin-sword string: two alternating slashes (120°, 112 px, 7 dmg), then a Swallow Sweep all around (r 130, 10 dmg).',
    skillName: 'Swallow Dive', skillDesc: 'Swoops to the aim point (up to 320 px, invulnerable): 30 dmg on landing (r 150), then 8 darts fly out in a ring (8 dmg each). +25% move speed for 3 s.', skillCd: 6,
    ultName: 'Thousand Swallows', ultDesc: '14 glowing jade swallows burst from Mei and hunt monsters within 650 px for 3.5 s: each dives twice (20 dmg per dive).',
    stats: {
      basic: { dmg: 7, finalDmg: 10, rate: 0.23, arc: 120, range: 112, finalR: 130, knockback: 22 },   // was Jade Darts: 3 x 5 dmg / 0.34 s, range 680
      skill: { cd: 6, dist: 320, flight: 0.34, r: 150, dmg: 30, darts: 8, dartDmg: 8, dartSpeed: 950, dartRange: 360, speed: 0.25, speedDur: 3 },
      ult: { birds: 14, dives: 2, dmg: 20, range: 650, dur: 3.5, hitR: 46 },
    },
    muzzle: { x: 0.4, y: 0.46 }, botRange: 70, ultTarget: false,
    windup: { basic: 0.045, skill: 0.1, ult: 0.26 },
    fx: { main: '#3ae0a0', core: '#eafff4', dark: '#0f5a3e', alt: '#ffd86a' },
    icons: { skill: 'icons/mei_skill', ult: 'icons/mei_ult' },
    sprite: 'heroes/mei', height: 105, color: '#3aa878', lightColor: '#c8ffe8', projColor: '#3ae0a0',
    voice: { low: 'My wings are tired! Healing, please!', dread: 'So dark... swallows sleep at night, you know.', fear: "I can't see the sky! Where do I fly?",
      pray: 'Up, up, like a swallow!', capture: 'Flag up! Swift as a swallow!', flagLost: 'They took our flag! Catch them!', revive: 'Up! The wind is still blowing!',
      downed: 'Feathers... falling...', kill: 'Swift!', greet: 'Hi hi! I am Mei! Did you see me fly?', dive: 'Swallow dive!', flock: 'Fly, my swallows!',
      camp: ['Swallows come back every spring. I always come back too.', 'My buns are not just cute. They hold my spare darts.', 'Race you to the next room! I will be there before you blink!'] },
  },
  // ------------------------------------------------------------------ Zahra: wide melee dancer, mirages, sun mandala
  zahra: {
    id: 'zahra', class: THIEF, attackType: 'melee', name: 'Zahra', title: 'Desert Dancer', role: 'Melee / Area Damage',
    unlock: 'explore',
    desc: 'A confident desert dancer with a long braid, a gold veil and two curved golden daggers. Every fight is a performance, and she always gets a standing ovation.',
    trait: { id: 'desert_rhythm', name: 'Desert Rhythm', desc: 'Each basic hit adds a rhythm stack for 2 s: +5% attack speed per stack (max 5)', per: 0.05, max: 5, dur: 2 },
    hp: 120, speed: 280,
    basic: 'zahra_basic', skill: 'zahra_skill', ult: 'zahra_ult',
    basicName: 'Crescent Dance', basicDesc: 'Wide alternating slashes with curved daggers (200°, 125 px, 9 dmg); every 3rd strike is a full spin (r 140, 13 dmg).',
    skillName: 'Mirage Step', skillDesc: 'Dashes 260 px forward slicing through monsters (20 dmg) and leaves 2 sand mirages along her path that dance for 3 s: 5 dmg every 0.5 s (r 120) and slow monsters 30%.', skillCd: 7,
    ultName: 'Dance of the Desert Sun', ultDesc: 'Dances for 4 s inside a blazing sun mandala that follows her (r 300): 6 golden crescents orbit in two rings and cut monsters for 9 dmg. Ends with a Solar Flare: 70 dmg (r 300) and burn (6 dmg/s for 3 s).',
    stats: {
      basic: { dmg: 9, spinDmg: 13, rate: 0.32, arc: 200, range: 125, spinR: 140, knockback: 25 },
      skill: { cd: 7, dist: 260, dashT: 0.18, width: 110, dmg: 20, mirageDur: 3, tick: 0.5, mirageR: 120, mirageDmg: 5, slow: 0.3 },
      ult: { r: 300, dur: 4, blades: 6, bladeR: 64, tick: 0.25, dmg: 9, flareDmg: 70, burnDps: 6, burnDur: 3, knockback: 140 },
    },
    muzzle: { x: 0.4, y: 0.46 }, botRange: 80, ultTarget: false,
    windup: { basic: 0.05, skill: 0.08, ult: 0.22 },
    fx: { main: '#ffb43a', core: '#fff6d8', dark: '#8a3a10', alt: '#3ad8e0', red: '#ff5a3a', sand: '#f0d090' },
    icons: { skill: 'icons/zahra_skill', ult: 'icons/zahra_ult' },
    sprite: 'heroes/zahra', height: 103, color: '#e08a2a', lightColor: '#ffe0a0', projColor: '#ffb43a',
    voice: { low: 'Healer! A dancer cannot dance on one leg!', dread: 'No sun? Then I will be the sun.', fear: "I can't see my steps! Everyone, keep the beat!",
      pray: 'Rise, flag, and dance in the wind!', capture: 'The flag is up! Applause, please!', flagLost: 'They stole our flag? How rude, mid-performance!', revive: 'Up! The dance is not finished!',
      downed: 'The music... stopped...', kill: 'Take a bow!', greet: 'Welcome to the show, darling!', mirage: 'Catch me if you can!', sun: 'Dance with the desert sun!',
      camp: ['The desert taught me two things: dance and never waste water.', 'My bells keep the rhythm. My daggers keep the peace.', 'One more dance before bed? Everyone? No? Just me, then!'] },
  },
};
export const ORDER_V8_THIEF = ['jinx', 'vesper', 'kit', 'hana', 'mei', 'zahra'];
