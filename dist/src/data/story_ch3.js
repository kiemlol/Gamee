// STORY MODE · Chapter 3 "The Red Giants of the Ruins" (docs/design/story_ch2_ch3.md §5). Pure data, Node-safe.
// Same stage format as data/story_ch2.js (read its header). User 2026-10-21: Chapter 3 = x20 HP, damage first x20 then
// lowered to x10 (the design's option B); every stage's dmgMul stays editable in the Balance Editor Story tab).
// Red troop monsters: game/story_monsters_ch23.js (rm_*). Thai: i18n/th_story_ch2_ch3.js.
import { mirrorMul } from './story_mirror.js';

export const CH3_ID = 'c3';
const L = (who, text, only) => (only ? [who, text, only] : [who, text]);
const X = 20;    // user 2026-10-21: Chapter 3 = x20 HP
const XD = 10;  // user 2026-10-21 (later): Chapter 3 damage lowered x20 -> x10 (too hard)
const mm = (mirror) => Object.assign({ mirror, mul: [X, XD] }, mirrorMul(mirror, X, XD));   // -> act, hpMul, dmgMul

// `only` tags in this chapter: 'odo' / 'nell' = the chapter companion (= the one who is NOT a hero yet), so a line tagged
// 'nell' plays when Odo already joined as a hero (Nell fights as the CPU companion) and vice versa.
export const CH3_PROLOGUE = {
  id: 'p', title: "Prologue: The Giants' Seat", th: 'บทนำ: ที่นั่งของยักษ์',
  lines: [
    L('chief', 'A pigeon came from the Outpost this morning... There are footprints as big as a cart on the upper bridge, heading down this way.'),
    L('nell', 'Odo got to be a hero, so now it is my turn! I will be the best companion ever!', 'nell'),
    L('odo', 'Miss Nell is a hero now, and I... am still the village soldier. A soldier escorts heroes. I am coming, sir!', 'odo'),
    L('lead', 'Then we go together. The camp is right below those cliffs - we stop them before they reach it.'),
  ],
};
export const CH3_EPILOGUE = {
  id: 'e', title: 'Epilogue: The Fruit Treaty', th: 'บทส่งท้าย: สนธิสัญญาผลไม้',
  lines: [
    // ---- branch A: the second companion is Odo
    L('narrator', 'The red giant kneels in front of the camp, breathing hard. Sergeant Odo steps out in front of the tents, shield held high, legs shaking a little.', 'odo'),
    L('odo', 'Stop right there! This is... my friends\' camp! ...If you are hungry, we have fruit. But no smashing the tents!', 'odo'),
    L('narrator', 'The giant looks at the dented shield, and at the small man who will not step back... and slowly puts the stone pillar down.', 'odo'),
    // ---- branch B: the second companion is Nell
    L('narrator', 'The red giant kneels in front of the camp. Nell walks up to him slowly, holding a big basket of fruit in both arms.', 'nell'),
    L('nell', 'Do not be scared... You are just hungry, right? Like the black monkeys. Like the white monkeys. All of you.', 'nell'),
    L('narrator', 'The giant takes one mango from the basket, with a finger bigger than Nell\'s whole arm... and turns back toward the hills.', 'nell'),
    // ---- both
    L('chief', 'The fig gardens in the ruins died in the drought... Next year we will plant new ones. Black monkeys, white monkeys, red giants: each troop in its own land.'),
    L('chief', 'My little Nell... did what a whole army could not.', 'nell'),
    L('nell', 'Hero! From now on I am in your army too! I will look after the monkeys of every colour on this mountain!', 'nell'),
    L('odo', 'Sir... if the camp\'s army is still missing someone to hold a shield... I would like to sign up!', 'odo'),
    L('odo', 'The Dowbrook Duo! ...I just made that name up, sir.'),
    L('nell', 'That name is so old-fashioned, Odo. ...But I like it.'),
    L('chief', 'I hear the biggest old tusked boar on the mountain has woken up... but that is a story for tomorrow.'),
  ],
};

export const CH3_STAGES = [
  { id: 's21', n: 1, num: 21, title: 'Over the Upper Bridge', th: 'ข้ามสะพานบน', type: 'battle', icon: 'sword', rec: 560, x: 0.405, y: 0.250,
    biome: 'forest', ...mm('s1'), count: 1, goal: 'Drive back the red scouts', waves: [{ rm_rope: 4, rm_roller: 2 }, { rm_rope: 4, rm_raider: 2, rm_roller: 2 }],
    stars: [{ kind: 'time', v: 120 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 900 }, { id: 'ancient_bone', n: 3 }, { id: 'iron_ingot', n: 4 }], exp: 700, bp: 180 },
    repeatDrops: [['ancient_bone', 1, 40]], enemies: ['rm_rope', 'rm_roller', 'rm_raider'],
    lines: {
      intro: [L('narrator', 'The old wooden bridge creaks. On the far side, big red shapes swing down from the cliffs on ropes.'),
        L('odo', 'They are... BIG, sir. Bigger than the white ones. Much bigger.', 'odo'), L('nell', 'Boulders! When one starts rolling, jump to the side!', 'nell')],
      outro: [L('lead', 'Only scouts... and they hit like the Snow Brute. Stay sharp.')],
    } },
  { id: 's22', n: 2, num: 22, title: 'The Watchtower Ruins', th: 'ซากหอสังเกตการณ์', type: 'defend', icon: 'shield', rec: 590, x: 0.445, y: 0.300,
    biome: 'forest', ...mm('s2'), count: 1, time: 90, baskets: 4, fruit: 10, prop: 'crate', snatcher: 'rm_snatcher', goal: 'Guard the supply crates',
    waves: [{ rm_rope: 3, rm_snatcher: 2 }],
    stars: [{ kind: 'supplies', v: 80 }, { kind: 'crates' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 950 }, { id: 'rune_stone', n: 2 }, { id: 'leather_strap', n: 4 }, { id: 'moon', n: 8 }], exp: 720, bp: 180 },
    repeatDrops: [['rune_stone', 1, 25]], enemies: ['rm_rope', 'rm_snatcher'],
    lines: {
      intro: [L('chief', 'The camp sent supplies up to the old watchtower. Four crates! Do not let those young giants run off with them.'),
        L('nell', 'The small red ones grab and run! Get them before they reach the edge!', 'nell'), L('odo', 'Nobody touches the camp\'s supplies. Not even giants.', 'odo')],
      outro: [L('chief', 'The crates are safe! The camp eats tonight. ...Mostly porridge, but still.')],
    } },
  { id: 's23', n: 3, num: 23, title: 'The Broken Courtyard', th: 'ลานกำแพงพัง', type: 'repair', icon: 'shield', rec: 620, x: 0.410, y: 0.355,
    biome: 'forest', ...mm('s4'), count: 1, posts: 4, prop: 'brace', goal: 'Brace the falling walls',
    waves: [{ rm_raider: 3, rm_rope: 3, rm_roller: 2 }],
    stars: [{ kind: 'time', v: 75 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 1000 }, { id: 'oak_plank', n: 6 }, { id: 'sun_ore', n: 2 }], exp: 740, bp: 190 },
    repeatDrops: [['sun_ore', 1, 25]], enemies: ['rm_raider', 'rm_rope', 'rm_roller'],
    lines: {
      intro: [L('narrator', 'The walls of the old courtyard lean over the only safe path. Brace them with planks, or the path will be buried.'),
        L('odo', 'Hold Interact at each wall. Carpentry under attack... my favourite kind of carpentry.', 'odo'), L('nell', 'The ones with helmets cut, and the cuts keep bleeding. Watch out!', 'nell')],
      outro: [L('lead', 'The path holds. These walls are older than the village... who built a city up here?')],
    } },
  { id: 's24', n: 4, num: 24, title: 'Rain of Masonry', th: 'ฝนก้อนอิฐ', type: 'survive', icon: 'paw', rec: 650, x: 0.372, y: 0.410,
    biome: 'forest', ...mm('s5'), count: 1, time: 90, charger: null, rain: { every: 2.2, r: 90, dmg: 10, style: 'rock' }, goal: 'Survive the falling masonry',
    waves: [{ rm_hurler: 2, rm_rope: 3 }],
    stars: [{ kind: 'rainHits', v: 3 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 1050 }, { id: 'emberstone', n: 2 }, { id: 'moon', n: 8 }], exp: 760, bp: 190 },
    repeatDrops: [['emberstone', 1, 15]], enemies: ['rm_hurler', 'rm_rope'],
    lines: {
      intro: [L('narrator', 'Around the lonely stone pillar, red giants on the walls rip out old bricks and hurl them down.'),
        L('nell', 'Bricks from the sky! Watch the shadows!', 'nell'), L('odo', 'Behind the rubble, sir! Their own rocks make good cover!', 'odo')],
      outro: [L('odo', 'Ninety seconds. I counted. Out loud. Again.', 'odo'), L('nell', 'Ha! Not a single brick hit me! ...Maybe one.', 'nell')],
    } },
  { id: 's25', n: 5, num: 25, title: 'Catch the Banner Thief', th: 'ไล่จับหัวขโมยธง', type: 'chase', icon: 'paw', rec: 680, x: 0.462, y: 0.450,
    biome: 'forest', ...mm('s6'), count: 1, time: 90, thief: 'rm_thief', loot: 'banner', goal: 'Catch the banner thief',
    waves: [{ rm_roller: 2 }],
    stars: [{ kind: 'catch', v: 60 }, { kind: 'checkpoint', v: 2 }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 1100 }, { id: 'gold_ingot', n: 1 }, { id: 'silk_thread', n: 6 }], exp: 780, bp: 200 },
    repeatDrops: [['gold_ingot', 1, 8]], enemies: ['rm_thief', 'rm_roller'],
    lines: {
      intro: [L('chief', 'The Dowbrook Banner! The banner the villagers sewed for the heroes! That young giant took it!'),
        L('nell', 'Through the big arch and down the stairs - I know a shortcut!', 'nell'), L('odo', 'That banner is village property! Halt, in the name of Dowbrook!', 'odo')],
      outro: [L('chief', 'Our banner! A bit muddy, a bit torn... and even more precious now.')],
    } },
  { id: 's26', n: 6, num: 26, title: 'The Berserker on the Stairs', th: 'ลิงแดงคลั่งบนบันได', type: 'elite', icon: 'skull', rec: 720, x: 0.485, y: 0.505,
    biome: 'forest', ...mm('s7'), count: 1, elite: 'rm_berserk', goal: 'Defeat the Twin-Club Berserker',
    waves: [{ rm_slab: 3, rm_roller: 3, rm_rope: 2 }],
    stars: [{ kind: 'time', v: 150 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 1400 }, { id: 'troll_hide', n: 4 }, { id: 'beast_horn', n: 3 }], exp: 850, bp: 240 },
    repeatDrops: [['beast_horn', 1, 35]], enemies: ['rm_berserk', 'rm_slab', 'rm_roller', 'rm_rope'],
    lines: {
      intro: [L('narrator', 'On the stone stairs down the cliff, a red giant with a club in each hand spins and roars. Stone-slab guards block the way.'),
        L('odo', 'Stone slabs this time! Hit them enough and they crack!', 'odo'), L('nell', 'The spinning one gets faster when it is hurt. Finish it quickly!', 'nell')],
      outro: [L('lead', 'It ran down the cliff... toward the gorge. Toward our camp.')],
    } },
  { id: 's27', n: 7, num: 27, title: 'Cliffside Supply Run', th: 'ส่งเสบียงริมผา', type: 'escort', icon: 'cart', rec: 760, x: 0.466, y: 0.570,
    biome: 'forest', ...mm('s8'), count: 1, time: 160, goal: 'Escort the supply cart',
    waves: [{ rm_rope: 3, rm_roller: 3, rm_raider: 2 }],
    stars: [{ kind: 'cart', v: 50 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 1200 }, { id: 'sun_ore', n: 3 }, { id: 'elustone', n: 2 }, { id: 'moon', n: 10 }], exp: 820, bp: 220 },
    repeatDrops: [['elustone', 1, 15]], enemies: ['rm_rope', 'rm_roller', 'rm_raider'],
    lines: {
      intro: [L('chief', 'The camp needs arrows and planks before the giants arrive. Walk the cart along the cliff path!'),
        L('odo', 'I will push. You protect me. ...I mean the cart. Again.', 'odo'), L('nell', 'They drop from the cliffs on ropes! Look up!', 'nell')],
      outro: [L('chief', 'The cart made it to camp. Everyone is building barricades now.')],
    } },
  { id: 's28', n: 8, num: 28, title: 'Rockfall in the Gorge', th: 'หินถล่มในหุบน้ำ', type: 'ambush', icon: 'shield', rec: 800, x: 0.400, y: 0.615,
    biome: 'forest', ...mm('s9'), count: 1, cages: 1, cageId: 'rm_rubble', caged: 'companion', goal: 'Dig your companion out',
    waves: [{ rm_hurler: 3, rm_roller: 3, rm_drum: 1 }, { rm_slab: 3, rm_raider: 3, rm_rope: 2 }],
    stars: [{ kind: 'rescue', v: 30 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 1300 }, { id: 'sun_stone', n: 1 }, { id: 'ancient_bone', n: 3 }], exp: 860, bp: 230 },
    repeatDrops: [['sun_stone', 1, 8]], enemies: ['rm_hurler', 'rm_roller', 'rm_drum', 'rm_slab'],
    lines: {
      intro: [L('odo', 'I am not stuck under the rocks, sir. I am... holding the rocks up so they do not fall on you. Yes. Holding.', 'odo'),
        L('nell', 'Ow! A rock is on my leg. It does not hurt much, but I cannot move! And a giant is drumming up there!', 'nell'),
        L('narrator', 'Smash the rock pile before the red troop closes in!')],
      outro: [L('odo', 'The holding worked perfectly. Thank you for... helping with it.', 'odo'), L('nell', 'Thank you! I knew you would dig me out!', 'nell')],
    } },
  { id: 's29', n: 9, num: 29, title: 'March to the Meadow', th: 'เดินทัพลงทุ่ง', type: 'gauntlet', icon: 'sword', rec: 850, x: 0.445, y: 0.665,
    biome: 'forest', ...mm('s10'), count: 1, elite: 'rm_berserk', elites: 2, goal: 'Reach the meadow',
    waves: [{ rm_rope: 4, rm_roller: 2, rm_raider: 2 }, { rm_slab: 2, rm_hurler: 2, rm_bullrider: 2, rm_drum: 1 }, { rm_rope: 3, rm_drum: 1, rm_raider: 2 }],
    stars: [{ kind: 'time', v: 300 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 1500 }, { id: 'anti_break_scroll', n: 1 }, { id: 'gold_ingot', n: 1 }, { id: 'golden_box', n: 1 }], exp: 900, bp: 260 },
    repeatDrops: [['gold_ingot', 1, 10]], enemies: ['rm_rope', 'rm_bullrider', 'rm_drum', 'rm_berserk'],
    lines: {
      intro: [L('narrator', 'Three stretches of forest path lead down to the meadow. The ground shakes behind you.'),
        L('odo', 'Bull riders! Knock the monkey off and the bull keeps running - get out of its way!', 'odo'),
        L('nell', 'The drummers make them tougher. Drummers first!', 'nell')],
      outro: [L('narrator', 'Below, the camp\'s tents and campfire. And from the far side of the meadow, something huge is coming.')],
    } },
  { id: 's30', n: 10, num: 30, title: 'The Red Colossus', th: 'ยักษ์แดงโคลอสซัส', type: 'boss', icon: 'skull', rec: 900, x: 0.420, y: 0.765,
    biome: 'forest', ...mm('s11'), count: 1, boss: 'red_colossus', arena: 'camp', goal: 'Defend the camp from the Red Colossus',
    stars: [{ kind: 'time', v: 300 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 2500 }, { id: 'mithril_ingot', n: 1 }, { id: 'colossus_fang', n: 1 }], exp: 1200, bp: 400, title: 'Colossus Breaker' },
    repeatDrops: [['colossus_fang', 1, 4], ['mithril_ingot', 1, 5]], enemies: ['red_colossus', 'rm_rope', 'rm_roller', 'rm_drum'],
    lines: {
      intro: [L('narrator', 'In the meadow in front of the camp, the ground shakes with every step. Every tent trembles. The campfire almost goes out.'),
        L('mon:red_colossus', '(slams the stone pillar into the ground - red dust rolls over the whole meadow)'),
        L('lead', 'This is our camp. We do not step back. Everyone - man the ballista! Lure him into the standing stones!')],
      outro: [L('narrator', 'The Red Colossus drops to one knee and lets go of the stone pillar.')],
    } },
];
export const CH3_BY_ID = Object.fromEntries(CH3_STAGES.map((s) => [s.id, s]));
export const CH3_CHESTS = [
  { at: 10, reward: { items: [{ id: 'gold_coin', n: 1200 }, { id: 'golden_box', n: 1 }] } },
  { at: 20, reward: { items: [{ id: 'gold_coin', n: 1800 }] } },
  { at: 30, reward: { items: [{ id: 'gold_coin', n: 2500 }, { id: 'colossus_fang', n: 1 }], title: 'Colossus Seat' } },
];
