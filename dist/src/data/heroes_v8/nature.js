// V8 Explore heroes, group "nature" (Court Mage acolyte + Forest Druid). Same record shape as src/data/heroes.js.
// Every V8 hero has unlock: 'explore'. MUST NOT import src/data/heroes.js (circular): plain data only.
// Abilities: src/game/abilities_v8/nature.js. Thai: src/i18n/th_v8_nature.js.
//   celeste  Court Mage (acolyte, art = mira_courtmage). Trait Firefly Grace = a healing firefly companion
//            (`companion: {type: 'firefly'}`, numbers in trait.every / heal / r). Ult = the glowing firefly swarm.
//   briar    Forest Druid (mage, art = sera_forestdruid). Trait Wild Bond = Bramble the bear, a melee companion
//            (`companion: {type: 'bear', ...}` = the bear's numbers, like HEROES.milo.pip; art pets/briar_bear_0..3).
// `companion.type` kinds are registered in game/companion.js COMPANION_KINDS by abilities_v8/nature.js.
export const HEROES_V8_NATURE = {
  celeste: {
    id: 'celeste', class: 'acolyte', attackType: 'magic', name: 'Alice', title: 'Court Mage', role: 'Healer / Support',
    unlock: 'explore',
    desc: 'The royal court\'s gentle mage: long dark hair, a gold circlet and a jewelled tome. A swarm of fireflies follows her everywhere. They mend wounds, and when the crown commands it, they fall like burning stars.',
    trait: { id: 'firefly_grace', name: 'Firefly Grace', desc: 'A healing firefly circles Alice. Every 3 s it flies to the most wounded ally within 450 px (Alice included) and heals 5% of their max HP.', every: 3, heal: 0.05, r: 450 },
    hp: 115, speed: 255,
    basic: 'celeste_basic', skill: 'celeste_skill', ult: 'celeste_ult',
    basicName: 'Firefly Spark', basicDesc: 'A glowing firefly darts out and homes in on a monster: 10 dmg.',
    skillName: 'Lantern Blessing', skillDesc: 'Golden light links up to 3 allies within 480 px (most wounded first, Alice included): each heals 24 HP, gains 20 courage and a light ward that blocks 20 damage for 5 s.', skillCd: 8,
    ultName: 'Firefly Tempest', ultDesc: 'A great swarm of glowing fireflies gathers above the aim point and dives onto the ground 6 times over 3 s (r 260): 18 dmg per dive. Allies inside heal 3% max HP per dive. The swarm counts as light.',
    stats: {
      basic: { dmg: 10, rate: 0.48, speed: 760, homing: 3.6, range: 740 },
      skill: { cd: 8, r: 480, links: 3, heal: 24, sanity: 20, ward: 20, wardDur: 5 },
      ult: { r: 260, gather: 0.55, waves: 6, gap: 0.5, dmg: 18, heal: 0.03, swarm: 90, divers: 16 },
    },
    companion: { type: 'firefly' },
    muzzle: { x: 0.5, y: 0.56 }, botRange: 400, ultTarget: true,
    windup: { basic: 0.08, skill: 0.14, ult: 0.3 },
    fx: { main: '#ffe36a', core: '#fffbe0', dark: '#5a2a8a', alt: '#c8ff7a', violet: '#b88aff', fly: '#c6ff3a' },
    icons: { skill: 'icons/celeste_skill', ult: 'icons/celeste_ult' },
    sprite: 'heroes/celeste', height: 112, color: '#8a4ac8', lightColor: '#ffe9a8', projColor: '#ffe36a',
    voice: { low: 'A healer who needs healing... how embarrassing.', dread: 'So dark... even the palace cellars were never this dim.', fear: 'I cannot see! Little fireflies, light the way!',
      pray: 'By royal decree, rise, little flag.', capture: 'The flag is secured. The court thanks you.', flagLost: 'Our flag! That was crown property!', revive: 'Rise, friend. Your story is not over yet.',
      downed: 'The lanterns... are going out...', kill: 'Dismissed.', greet: 'Good day. Alice, mage of the royal court, at your service.', bless: 'Light, mend them!', swarm: 'Fireflies, descend!',
      camp: ['The queen once asked me for a star. I brought her a firefly. She laughed for a week.', 'Every firefly has a name. That one is Sir Glimmer.', 'Rest now. I will keep the lanterns lit.'] },
  },
  briar: {
    id: 'briar', class: 'mage', attackType: 'magic', name: 'Isabel', title: 'Forest Druid', role: 'Summoner / Control',
    unlock: 'explore',
    desc: 'A cheerful druid with moss-green hair and a flower crown, raised by the deep forest. Her blooming staff burns with a gentle wildfire, and her best friend is Bramble, a very big, very loyal bear.',
    trait: { id: 'wild_bond', name: 'Wild Bond', desc: 'Bramble, a big forest bear, wakes beside Isabel and fights in melee (scales with M.ATK). Every swipe that lands shortens her skill cooldown by 0.5 s.', cdr: 0.5 },
    hp: 105, speed: 255,
    basic: 'briar_basic', skill: 'briar_skill', ult: 'briar_ult',
    basicName: 'Wildfire Seed', basicDesc: 'Flicks a glowing seed of forest fire: 10 dmg and a light burn (3 dmg/s for 2 s).',
    skillName: 'Bramble Leap', skillDesc: 'Bramble leaps onto the aim point (reach 560) and crashes down (r 170): 40 dmg, knockback and a 0.8 s stun. Then he fights in a frenzy for 4 s (+60% attack speed).', skillCd: 8,
    ultName: 'Wildroot Grasp', ultDesc: 'Glowing roots burst from the ground at the aim point (r 270): 50 dmg, and every monster inside is grabbed and STUNNED for 2.5 s. The roots keep squeezing for 3.5 s: 10 dmg every 0.5 s and 50% slow.',
    stats: {
      basic: { dmg: 10, rate: 0.45, speed: 950, range: 760, burnDps: 3, burnDur: 2 },
      skill: { cd: 8, reach: 560, leap: 0.5, r: 170, dmg: 40, stun: 0.8, knockback: 120, frenzy: 4, aspd: 0.6 },
      ult: { r: 270, tel: 0.35, dmg: 50, stun: 2.5, dur: 3.5, tick: 0.5, tickDmg: 10, slow: 0.5, roots: 16 },
    },
    // Bramble (abilities_v8/nature.js BearCompanion): swipe dmg scales with Isabel's M.ATK like her own hits; every
    // `maul`-th swipe is a heavy maul (x maulMul, maulStun). aggro = how far from Isabel he picks fights (or `near` px
    // from himself), leash = how far he may roam from her, h = on-screen height of his idle pose.
    companion: { type: 'bear', dmg: 18, rate: 1.2, arc: 140, range: 120, knockback: 90, maul: 3, maulMul: 1.6, maulStun: 0.5, aggro: 560, near: 320, leash: 720, speed: 330, h: 150 },
    muzzle: { x: 0.8, y: 0.6 }, botRange: 420, ultTarget: true,
    windup: { basic: 0.07, skill: 0.14, ult: 0.3 },
    fx: { main: '#9be84a', core: '#fbffe0', dark: '#2f6a1a', alt: '#ffb43a', bark: '#6a4424', bloom: '#fff2c8' },
    icons: { skill: 'icons/briar_skill', ult: 'icons/briar_ult' },
    sprite: 'heroes/briar', height: 95, color: '#6aa83a', lightColor: '#e0ffb0', projColor: '#ffb43a',
    voice: { low: 'Ouch! Bramble, I need a hug... and a healer!', dread: "It's so dark... the forest never feels this cold.", fear: "I can't see! Bramble, stay close, okay?",
      pray: 'Grow, little flag! Grow tall!', capture: 'The flag is ours! Bramble, happy dance!', flagLost: 'Hey! Leave our flag alone!', revive: 'Up you get! The forest is not done with you!',
      downed: 'Bramble... guard me...', kill: 'Back to the soil!', greet: 'Hi! This is Bramble. He likes you!', leap: 'Get them, Bramble!', roots: 'Roots of the deep wood, hold them!',
      camp: ['Bramble ate all the honey again. I am not even surprised.', 'Shh... listen. The trees are telling stories tonight.', 'My staff only burns bad things. Mostly.'] },
  },
};
export const ORDER_V8_NATURE = ['celeste', 'briar'];
