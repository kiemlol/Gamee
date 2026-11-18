// V8 Explore heroes, group "gunner" (filled by its owner). Same record shape as src/data/heroes.js HEROES entries.
// Every V8 hero has unlock: 'explore' (recruited through Explore > Bonds at 100%, see src/game/explore_bonds.js).
// MUST NOT import src/data/heroes.js (circular): plain data only.
// Abilities: src/game/abilities_v8/gunner.js. Thai: src/i18n/th_v8_gunner.js. Art: heroes/<id>_0..3 (from the Thorgar
// skins mountainking / runesmith / deadeye), icons/<id>_skill|_ult, Harok's gadgets props/hawke_turret_base|_head|_drone.
//   durgan  Mountain King    close-range bruiser gunner: golden blunderbuss fan, point-blank Mountain Breaker, crystal
//                            spire ring + Mountain King stance. Trait Crown Jewel (every 4th blast is a Royal Shot).
//   rurik   Runesmith        rune shots that brand monsters (Rune Brand: 3rd rune detonates), chain-lightning Thunder
//                            Rune, placed Rune of Ruin circle that pulls, then erupts and detonates every brand.
//   hawke   Deadeye Veteran  long rifle (Deadeye: hits beyond trait.dist always crit), Sentry Turret gadget (range 500,
//                            life 12 s, max 2), Orb Drones ult (2 drones orbit him 20 s firing piercing lasers).
// Extra voice keys (ability shouts): durgan.breaker / .crown, rurik.thunder / .ruin, hawke.turret / .drones.
export const HEROES_V8_GUNNER = {
  durgan: {
    id: 'durgan', class: 'gunner', attackType: 'ranged', name: 'Durgan', title: 'Mountain King', role: 'Close-range Cannoneer / Bruiser',
    unlock: 'explore',
    desc: 'The exiled king of the Iron Mountain: a white braided beard, a jewelled crown and a golden royal blunderbuss. Gruff, proud and fiercely protective of "his people", which now includes you.',
    trait: { id: 'crown_jewel', name: 'Crown Jewel', desc: 'Every 4th blunderbuss blast is a Royal Shot: +60% damage and the golden pellets pierce one extra monster', every: 4, dmg: 1.6, pierce: 1 },
    hp: 170, speed: 235,
    basic: 'durgan_basic', skill: 'durgan_skill', ult: 'durgan_ult',
    basicName: 'Royal Blunderbuss', basicDesc: 'A blast of 5 golden pellets in a 24° fan: 7 dmg each (35 point-blank), 560 px, light knockback.',
    skillName: 'Mountain Breaker', skillDesc: 'A point-blank royal slug: a golden cone blast (80°, 330 px) deals 48 dmg, knocks monsters far back and stuns them for 1 s. The recoil slides Durgan 130 px backwards.', skillCd: 7,
    ultName: 'King of the Mountain', ultDesc: 'Slams the ground: a ring of crystal-gold spires erupts around him (r 280) for 80 dmg, knockback and a 1.2 s stun. Then he is the Mountain King for 7 s: 35% less damage taken, +35% attack speed, and every blast is a Royal Shot.',
    stats: {
      basic: { dmg: 7, count: 5, spread: 24, rate: 0.8, speed: 1250, range: 560, knockback: 26 },
      skill: { cd: 7, arc: 80, range: 330, dmg: 48, knockback: 260, stun: 1.0, recoil: 130, recoilT: 0.22 },
      ult: { r: 280, spires: 12, rise: 0.32, dmg: 80, knockback: 170, stun: 1.2, dur: 7, takenMul: 0.65, aspd: 0.35 },
    },
    muzzle: { x: 0.43, y: 0.58 }, botRange: 230, ultTarget: false,
    windup: { basic: 0.09, skill: 0.16, ult: 0.28 },
    fx: { main: '#ffc83a', core: '#fff8dc', dark: '#7a4a10', alt: '#3fe8d8', royal: '#2a6aa8' },
    icons: { skill: 'icons/durgan_skill', ult: 'icons/durgan_ult' },
    sprite: 'heroes/durgan', height: 107, color: '#2f8a8a', lightColor: '#ffe6a8', projColor: '#ffd23a',
    voice: { low: 'The king is wounded! A healer, by royal decree!', dread: 'Darker than the deepest hall of my mountain...', fear: 'I cannot see! Guards! ...Ah. I have no guards.',
      pray: 'Raise the banner, in the name of the Mountain!', capture: 'This land is claimed for the Mountain Throne!', flagLost: 'Treason! They took our banner!', revive: 'Rise, loyal subject. Your king commands it.',
      downed: 'A king... does not... kneel...', kill: 'Bow!', greet: 'Kneel. ...Fine, a nod will do.', breaker: 'Kneel before the mountain!', crown: 'I am the KING of this mountain!',
      camp: ['A crown is heavy. That is why dwarves have strong necks.', 'Once I ruled a mountain. Now I rule this campfire. It will do.', 'This blunderbuss was forged from the royal treasury. All of it.'] },
  },
  rurik: {
    id: 'rurik', class: 'gunner', attackType: 'ranged', name: 'Rurik', title: 'Runesmith', role: 'Ranged / Rune Control',
    unlock: 'explore',
    desc: 'A young dwarven runesmith with a fiery braided beard and a cannon carved with glowing runes. Every shell he loads is hand-engraved, and every rune has a story he would love to tell you.',
    trait: { id: 'rune_brand', name: 'Rune Brand', desc: 'His hits brand monsters with a glowing rune; the 3rd rune detonates for 30 dmg in a small burst (r 100)', stacks: 3, dmg: 30, r: 100, dur: 6 },
    hp: 140, speed: 240,
    basic: 'rurik_basic', skill: 'rurik_skill', ult: 'rurik_ult',
    basicName: 'Rune Shot', basicDesc: 'A glowing rune-carved slug: 17 dmg and knockback; it brands the monster it hits.',
    skillName: 'Thunder Rune', skillDesc: 'A thunder-rune shell: 34 dmg and a 0.5 s stun, then cyan lightning chains to 4 more monsters nearby (260 px, -15% per jump). Every monster struck is branded.', skillCd: 6,
    ultName: 'Rune of Ruin', ultDesc: 'Engraves a giant rune circle at the aim point (r 270): it pulls monsters in and slows them 50% for 1.2 s, then erupts in pillars of rune-light for 110 dmg and a 1 s stun, detonating every rune brand inside. The circle glows for 3 s (counts as light).',
    stats: {
      basic: { dmg: 17, rate: 0.6, speed: 1350, range: 880, knockback: 40 },
      skill: { cd: 6, dmg: 34, speed: 1500, range: 900, chains: 4, chainR: 260, falloff: 0.85, stun: 0.5 },
      ult: { r: 270, charge: 1.2, slow: 0.5, pull: 70, dmg: 110, stun: 1.0, glow: 3, pillars: 6 },
    },
    muzzle: { x: 0.5, y: 0.6 }, botRange: 470, ultTarget: true,
    windup: { basic: 0.08, skill: 0.14, ult: 0.3 },
    fx: { main: '#4fe8ff', core: '#eaffff', dark: '#14507a', alt: '#ffc84a', rune: '#8affe0' },
    icons: { skill: 'icons/rurik_skill', ult: 'icons/rurik_ult' },
    sprite: 'heroes/rurik', height: 101, color: '#2f9ab8', lightColor: '#b8f4ff', projColor: '#7af0ff',
    voice: { low: 'My runes are flickering! Healer!', dread: 'Too dark... even the runes are whispering.', fear: "Can't see a thing! Good thing my runes glow!",
      pray: 'A rune of rising, for the flag!', capture: 'Flag secured! I will carve its name in stone.', flagLost: 'They stole our flag! That is a curse-rune offence!', revive: 'Up you get! A rune of mending, on the house.',
      downed: 'The runes... went dark...', kill: 'Branded!', greet: 'Hail, friend! Want to see a rune?', thunder: 'Thunder in the stone!', ruin: 'By the runes of my fathers!',
      camp: ['This rune means "boom". So does this one. Dwarvish is a practical language.', 'I carve one rune every night. Grandfather carved two. Show-off.', 'Every shell gets a name. This one is called Gerda.'] },
  },
  hawke: {
    id: 'hawke', class: 'gunner', attackType: 'ranged', name: 'Harok', title: 'Deadeye Veteran', role: 'Long-range Sniper / Gadgets',
    unlock: 'explore',
    desc: 'A one-eyed dwarven sharpshooter with a scoped long rifle and a coat full of gadgets. Forty years of wars and he still never misses. He talks to his drones. They do not talk back. Yet.',
    trait: { id: 'deadeye', name: 'Deadeye', desc: 'His rifle shots that hit monsters more than 450 px away are always CRITICAL', dist: 450 },
    hp: 125, speed: 245,
    basic: 'hawke_basic', skill: 'hawke_skill', ult: 'hawke_ult',
    basicName: 'Long Rifle', basicDesc: 'A fast scoped rifle shot: 20 dmg, very long range (1150 px), knockback.',
    skillName: 'Sentry Turret', skillDesc: 'Deploys a brass sentry turret beside him. It locks onto monsters within 500 px and fires a glowing bolt every 0.5 s (8 dmg) for 12 s. Up to 2 turrets at once (a 3rd replaces the oldest).', skillCd: 8,
    ultName: 'Orb Drones', ultDesc: 'Launches 2 flying orb drones that circle Harok for 20 s. Each fires a glowing laser at a monster within 520 px every 0.55 s: 9 dmg, piercing everything along the beam.',
    stats: {
      basic: { dmg: 20, rate: 0.8, speed: 2400, range: 1150, knockback: 50 },
      skill: { cd: 8, range: 500, rate: 0.5, dmg: 8, life: 12, max: 2, speed: 1500, place: 80 },
      ult: { drones: 2, dur: 20, range: 520, rate: 0.55, dmg: 9, orbitR: 108, beamW: 24, over: 140 },
    },
    muzzle: { x: 0.5, y: 0.6 }, botRange: 600, ultTarget: false,
    windup: { basic: 0.1, skill: 0.16, ult: 0.3 },
    fx: { main: '#ffb03a', core: '#fff6e0', dark: '#5a3410', alt: '#ff3a4a', laser: '#ff4a5a' },
    icons: { skill: 'icons/hawke_skill', ult: 'icons/hawke_ult' },
    sprite: 'heroes/hawke', height: 113, color: '#a0682a', lightColor: '#ffd8a0', projColor: '#ffe0a0',
    voice: { low: 'Took one. Patch me up, will you?', dread: 'Dark as a powder cellar. Seen worse.', fear: "Can't see. One eye was bad enough!",
      pray: 'Taking the flag. Cover me.', capture: 'Flag secured. Textbook.', flagLost: "Flag's gone. Somebody wasn't watching.", revive: 'Up, rookie. Not today.',
      downed: 'Getting... too old... for this...', kill: 'Bullseye.', greet: 'Hmph. Another recruit.', turret: 'Turret down. Watch this.', drones: 'Drones up! Light them up!',
      camp: ['Lost the eye in the Ash War. Kept the aim.', 'The drones are called Bolt and Rivet. Better company than most soldiers.', 'Forty years of wars. This campfire is the best part.'] },
  },
};
export const ORDER_V8_GUNNER = ['durgan', 'rurik', 'hawke'];
