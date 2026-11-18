// STORY MODE · Chapter 1 "The Monkeys Behind the Hill" (docs/design/story_territory_worldboss.md §3). Pure data, Node-safe.
// Logic: game/story_mode.js (save, start / end, stars, rewards), game/story_room.js (the room objectives + companion),
// game/story_monsters.js (the monkeys / boars / Old Blackback). UI: scenes/story.js. Thai: i18n/th_story_ch1.js.
// Balance Editor ("ปรับแต่ง", Story tab) edits the numbers below through data/overrides.js (`story` section): per stage
// hpMul / dmgMul / count (monster count x) / waves / time / stars thresholds / stamina / firstReward.
//
// Stage fields:
//   id ('s1'..), n (1..11), title / th (UI name; th = Thai name shown as a subtitle), type (objective kind, story_room.js
//   OBJ: battle | defend | escort | repair | survive | chase | elite | ambush | gauntlet | boss), icon (map pin:
//   sword | shield | cart | paw | skull), rec (recommended power), x / y (pin on the Vol 1 map art, fractions),
//   biome, act (0-2: the roguelite act numbers the monsters use - ACT_MULT hp / dmg + monster DEF; default 0), night (true = night room), hpMul / dmgMul (monster HP / damage x, on top of the Act-1 numbers), count
//   (monster count x, party-size scaling on top), waves ([{monster id: n}] spawned in order), time (s: survive / defend
//   length, chase / escort limits), elite / boss (monster id), stars ([★2, ★3] conditions {kind, v}: ★1 = win),
//   firstReward / repeatReward ([{id, n}] + exp / bp; gold_coin = Gold Token, star_token, moon = Silver Tokens),
//   repeatDrops ([[item, n, chance %]] rolled on replays x GAME_RULES.storyDropRate), enemies (shown on the card),
//   lines {intro: [[who, text, only?]], outro: [...]} (who: chief | odo | nell | lead | narrator | mon:<id>;
//   only: 'odo' | 'nell' = said only with that companion).
export const CH1_ID = 'c1';

/** Speaker plates (UI). art = NPC sheet (props/npc_<id>_N) or a hero-like sheet (heroes/<id>_N). */
export const CH1_CAST = {
  chief: { name: 'Seera', title: 'Chief of Dowbrook', art: 'props/npc_chief', color: '#ffc870' },
  odo: { name: 'Sergeant Odo', title: 'Dowbrook Guard', art: 'heroes/story_odo', color: '#9ad07a' },
  nell: { name: 'Nell', title: "The Chief's Granddaughter", art: 'heroes/story_nell', color: '#ff8a6a' },
};

const L = (who, text, only) => (only ? [who, text, only] : [who, text]);

export const CH1_PROLOGUE = {
  id: 'p', title: "Prologue: The Chief's Bell", th: 'บทนำ: เสียงกระดิ่งผู้ใหญ่บ้าน',
  lines: [
    L('narrator', 'Dowbrook Village, at the foot of Thornback Ridge. A small brass bell rings and rings...'),
    L('chief', 'Ah! The heroes from the camp really came! Sit, sit. Have a cup of honey tea... It is a long story, but I will keep it short.'),
    L('chief', 'A troop of monkeys comes down from behind the hill every morning to eat the fruit in our orchards. At first it was two or three. Now it is an army!'),
    L('chief', 'Yesterday they came riding wild boars! I am seventy-two years old and I have never seen anything like it.'),
    L('odo', 'The village guard is just me, sir... and my new helmet. The monkeys took the old one.'),
    L('nell', 'Grandpa! I am coming too! I know every path up the hill. And those monkeys are not mean, they are just hungry!'),
    L('chief', '(sigh) ...Hero, please choose who goes with you. I cannot stop these two anymore.'),
  ],
};
export const CH1_EPILOGUE = {
  id: 'e', title: 'Epilogue: Fruit for Everyone', th: 'บทส่งท้าย: ผลไม้สำหรับทุกคน',
  lines: [
    L('narrator', 'Old Blackback leads the troop back up the ridge. The orchards of Dowbrook are quiet again.'),
    L('nell', 'Grandpa, can we plant banana and mango trees on the far hill for them? Then they will not need to come down again.'),
    L('chief', 'A fine idea... And we need someone to watch the ridge, so we know before they come back.'),
    L('odo', 'I would like to call it Thornback Outpost, sir! ...And I would like a new helmet, please.'),
    L('odo', 'Hero, the village is giving me a medal for bravery! I was only a little bit scared.', 'odo'),
    L('nell', 'I planted the first fruit tree for the monkeys myself! The little ones were watching me from the rocks.', 'nell'),
    L('chief', 'Hero, that ridge now belongs to whoever can take care of it. If you want to raise your flag there, go right ahead.'),
  ],
};

export const CH1_STAGES = [
  { id: 's1', n: 1, title: 'Fruit Thieves', th: 'หัวขโมยผลไม้', type: 'battle', icon: 'sword', rec: 80, x: 0.167, y: 0.792,
    biome: 'forest', hpMul: 1.0, dmgMul: 1.0, count: 1, waves: [{ monkey_club: 5 }, { monkey_club: 8 }],
    stars: [{ kind: 'time', v: 90 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 120 }, { id: 'wood', n: 4 }], exp: 60, bp: 40 },
    repeatDrops: [['wood', 2, 60], ['herb', 1, 40], ['leather', 1, 25]], enemies: ['monkey_club'],
    lines: {
      intro: [L('chief', 'There they are, in the apple trees! Shoo them out of the orchard, please!'), L('odo', 'Stand firm! They throw sticks, but they never hit... much.', 'odo'), L('nell', 'Just scare them off! They run away when you chase them.', 'nell')],
      outro: [L('chief', 'Ha ha! Look at them run! But they will be back tomorrow, I am sure of it.')],
    } },
  { id: 's2', n: 2, title: 'Guard the Orchard', th: 'เฝ้าสวนผลไม้', type: 'defend', icon: 'shield', rec: 95, x: 0.239, y: 0.758,
    biome: 'forest', hpMul: 1.15, dmgMul: 1.05, count: 1, time: 90, baskets: 5, fruit: 10, waves: [{ monkey_club: 3, monkey_snatcher: 2 }],
    stars: [{ kind: 'fruit', v: 80 }, { kind: 'baskets' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 140 }, { id: 'honeycomb', n: 2 }, { id: 'herb', n: 3 }], exp: 70, bp: 40 },
    repeatDrops: [['honeycomb', 1, 45], ['herb', 2, 55]], enemies: ['monkey_club', 'monkey_snatcher'],
    lines: {
      intro: [L('odo', 'Five baskets, and not a single fruit lost! ...At least not more than half.'), L('nell', 'Watch out for the ones that sneak in and grab fruit! If they reach the trees, we will never catch them.')],
      outro: [L('chief', 'The baskets are safe! Tonight everyone in Dowbrook gets apple pie.')],
    } },
  { id: 's3', n: 3, title: 'Stones on the Path', th: 'ก้อนหินกลางทาง', type: 'escort', icon: 'cart', rec: 110, x: 0.194, y: 0.650,
    biome: 'forest', hpMul: 1.3, dmgMul: 1.1, count: 1, time: 150, waves: [{ monkey_sling: 3, monkey_club: 3 }],
    stars: [{ kind: 'cart', v: 50 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 160 }, { id: 'leather', n: 3 }, { id: 'cloth', n: 2 }], exp: 80, bp: 50 },
    repeatDrops: [['leather', 1, 50], ['cloth', 1, 40]], enemies: ['monkey_sling', 'monkey_club'],
    lines: {
      intro: [L('chief', 'The fruit cart must reach the market over the hill. Walk beside it and keep the stones off!'), L('odo', 'I will push. You... protect me. I mean the cart.', 'odo'), L('nell', 'The sling monkeys hide on the rocks. Look up!', 'nell')],
      outro: [L('chief', 'The cart made it! And only a few bruised apples. Well done!')],
    } },
  { id: 's4', n: 4, title: 'The Broken Fence', th: 'รั้วพัง', type: 'repair', icon: 'shield', rec: 125, x: 0.250, y: 0.550,
    biome: 'forest', hpMul: 1.45, dmgMul: 1.15, count: 1, posts: 4, waves: [{ monkey_spear: 3, monkey_club: 3, monkey_sling: 2 }],
    stars: [{ kind: 'time', v: 60 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 180 }, { id: 'oak_plank', n: 3 }, { id: 'iron_ore', n: 2 }], exp: 90, bp: 50 },
    repeatDrops: [['oak_plank', 1, 50], ['iron_ore', 1, 35]], enemies: ['monkey_spear', 'monkey_club', 'monkey_sling'],
    lines: {
      intro: [L('chief', 'They broke the orchard fence in four places! Hold Interact at each post to fix it.'), L('odo', 'Spear monkeys! Do not stand in a straight line in front of them!', 'odo'), L('nell', 'The spear ones jump back after they poke. Hit them then!', 'nell')],
      outro: [L('chief', 'Good as new! Better than new, even. I could not have done it faster myself. Well... maybe at your age.')],
    } },
  { id: 's5', n: 5, title: 'Tusks in the Fields', th: 'เขี้ยวกลางทุ่ง', type: 'survive', icon: 'paw', rec: 140, x: 0.300, y: 0.617,
    biome: 'forest', hpMul: 1.6, dmgMul: 1.2, count: 1, time: 75, waves: [{ wild_boar: 2, monkey_club: 3 }],
    stars: [{ kind: 'hits', v: 3 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 200 }, { id: 'leather', n: 4 }, { id: 'beast_horn', n: 1 }], exp: 100, bp: 60 },
    repeatDrops: [['leather', 2, 50], ['beast_horn', 1, 15]], enemies: ['wild_boar', 'monkey_club'],
    lines: {
      intro: [L('chief', 'Wild boars in the fields! When they scrape the ground, get out of the way!'), L('chief', 'They say the oldest boar on the ridge is as big as two carts. The Great Tusker. Even the monkeys do not dare ride him.'), L('nell', 'Boars that hit a tree get dizzy. Make them miss!', 'nell')],
      outro: [L('odo', 'Seventy-five seconds! I counted every one of them. Out loud.')],
    } },
  { id: 's6', n: 6, title: 'Catch the Bell Thief', th: 'ไล่จับลิงขโมยกระดิ่ง', type: 'chase', icon: 'paw', rec: 155, x: 0.244, y: 0.467,
    biome: 'forest', hpMul: 1.75, dmgMul: 1.25, count: 1, time: 90, waves: [{ monkey_sling: 2 }],
    stars: [{ kind: 'catch', v: 60 }, { kind: 'checkpoint', v: 2 }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 220 }, { id: 'copper_ore', n: 3 }, { id: 'moon', n: 3 }], exp: 110, bp: 60 },
    repeatDrops: [['copper_ore', 2, 55]], enemies: ['monkey_bellthief', 'monkey_sling'],
    lines: {
      intro: [L('chief', 'The bell! The bell of my great-grandfather! That monkey took it!'), L('nell', 'This way! The shortcut through the corn field is faster!', 'nell'), L('odo', 'Stop right there, monkey! That is an official order!', 'odo')],
      outro: [L('chief', 'My bell! Oh, thank you, thank you! It still rings like the day it was made.')],
    } },
  { id: 's7', n: 7, title: 'The Brute at the Bridge', th: 'เจ้ายักษ์ที่สะพาน', type: 'elite', icon: 'skull', rec: 175, x: 0.281, y: 0.437,
    biome: 'forest', act: 1, hpMul: 1.9, dmgMul: 1.3, count: 1, elite: 'brute_ape', waves: [{ monkey_shield: 3, monkey_sling: 3, monkey_club: 2 }],
    stars: [{ kind: 'time', v: 120 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 300 }, { id: 'troll_hide', n: 2 }, { id: 'monster_fang', n: 2 }], exp: 140, bp: 80 },
    repeatDrops: [['troll_hide', 1, 30], ['monster_fang', 1, 45]], enemies: ['brute_ape', 'monkey_shield', 'monkey_sling'],
    lines: {
      intro: [L('narrator', 'A huge ape sits on the old wooden bridge. Behind it, monkeys with barrel lids for shields.'), L('odo', 'Shield monkeys! Hit them from the side or from behind!', 'odo'), L('nell', 'The big one slams the ground. Step out of the circle!', 'nell')],
      outro: [L('chief', 'The bridge is open again! The brute ran off up the ridge, holding its head.')],
    } },
  { id: 's8', n: 8, title: 'Riders in the Bamboo', th: 'นักขี่ในป่าไผ่', type: 'battle', icon: 'sword', rec: 195, x: 0.183, y: 0.400,
    biome: 'forest', act: 1, night: true, hpMul: 2.05, dmgMul: 1.35, count: 1, waves: [{ boar_rider: 2, monkey_coconut: 2 }, { boar_rider: 2, wild_boar: 2, monkey_coconut: 1 }, { boar_rider: 3, wild_boar: 2, monkey_coconut: 2 }],
    stars: [{ kind: 'riders', v: 3 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 260 }, { id: 'wood', n: 5 }, { id: 'monster_fang', n: 3 }], exp: 130, bp: 70 },
    repeatDrops: [['wood', 2, 55], ['monster_fang', 1, 40]], enemies: ['boar_rider', 'monkey_coconut', 'wild_boar'],
    lines: {
      intro: [L('narrator', 'Night falls over the bamboo forest. Hooves thunder between the stalks.'), L('odo', 'Riders! Knock the monkey off and the boar runs home!', 'odo'), L('nell', 'Coconuts from above! Watch the red circles!', 'nell')],
      outro: [L('chief', 'Three waves of riders! Even the boars will be telling stories about you.')],
    } },
  { id: 's9', n: 9, title: 'Ambush at the Falls', th: 'ซุ่มโจมตีที่น้ำตก', type: 'ambush', icon: 'shield', rec: 215, x: 0.239, y: 0.358,
    biome: 'forest', act: 1, hpMul: 2.2, dmgMul: 1.4, count: 1, waves: [{ monkey_coconut: 3, monkey_sling: 3, monkey_club: 2 }, { monkey_shield: 3, monkey_spear: 3, monkey_club: 2 }],
    stars: [{ kind: 'rescue', v: 30 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 280 }, { id: 'silk_thread', n: 3 }, { id: 'moon', n: 4 }], exp: 140, bp: 70 },
    repeatDrops: [['silk_thread', 1, 45], ['wood', 1, 40]], enemies: ['monkey_coconut', 'monkey_sling', 'monkey_shield', 'monkey_spear'],
    lines: {
      intro: [L('nell', 'Eek! A vine net! I am okay, but I cannot get out... and there are coconuts flying at me!', 'nell'), L('odo', 'I am not caught in a trap. I am... luring the enemy. Yes. Luring.', 'odo'), L('narrator', 'Break the bamboo cage before the troop closes in!')],
      outro: [L('nell', 'Thank you! I knew you would come!', 'nell'), L('odo', 'The luring worked perfectly. Thank you for... helping with it.', 'odo')],
    } },
  { id: 's10', n: 10, title: 'Climb to Troop Rock', th: 'ปีนสู่ลานหินฝูงลิง', type: 'gauntlet', icon: 'sword', rec: 235, x: 0.206, y: 0.300,
    biome: 'forest', act: 1, hpMul: 2.35, dmgMul: 1.45, count: 1, elite: 'tusker_boar',
    waves: [{ monkey_club: 4, monkey_sling: 2, monkey_spear: 2 }, { monkey_shield: 2, monkey_coconut: 2, boar_rider: 2 }, { wild_boar: 2, monkey_club: 3, brute_ape: 1 }],
    stars: [{ kind: 'time', v: 240 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 320 }, { id: 'beast_horn', n: 2 }, { id: 'iron_ingot', n: 2 }, { id: 'golden_box', n: 1 }], exp: 160, bp: 90 },
    repeatDrops: [['beast_horn', 1, 25], ['iron_ingot', 1, 35]], enemies: ['monkey_club', 'monkey_shield', 'boar_rider', 'tusker_boar', 'brute_ape'],
    lines: {
      intro: [L('narrator', 'Three ledges lead up to Troop Rock. No time to rest between them.'), L('chief', 'I heard the Great Tusker himself roams these slopes... Be careful up there.'), L('odo', 'Up, up, up! My knees are not made for mountains!', 'odo')],
      outro: [L('nell', 'Troop Rock is right above us. I can hear him... the big one.')],
    } },
  { id: 's11', n: 11, title: 'Old Blackback', th: 'ลิงดำเฒ่า', type: 'boss', icon: 'skull', rec: 260, x: 0.311, y: 0.282,
    biome: 'forest', act: 1, hpMul: 1.6, dmgMul: 1.5, count: 1, boss: 'blackback_ape',
    stars: [{ kind: 'time', v: 180 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 500 }, { id: 'beast_horn', n: 3 }, { id: 'blackback_fang', n: 1 }], exp: 250, bp: 150, title: 'Ridge Keeper' },
    repeatDrops: [['beast_horn', 1, 35], ['blackback_fang', 1, 8]], enemies: ['blackback_ape', 'monkey_club', 'monkey_sling'],
    lines: {
      intro: [L('narrator', 'On the great flat rock, a huge black ape slowly stands up. He is taller than a cart, and the fur on his back is grey as ash.'), L('mon:blackback_ape', '(beats his chest: THUMP, THUMP, THUMP - the sound echoes over the whole ridge)'), L('lead', 'That is the leader. If he backs down, the whole troop will leave.')],
      outro: [L('narrator', 'Old Blackback kneels, beats his chest softly one last time... and leads his troop back up the hill.')],
    } },
];
export const CH1_BY_ID = Object.fromEntries(CH1_STAGES.map((s) => [s.id, s]));
/** Chapter star chests (total stars of the chapter): rewards like firstReward. */
export const CH1_CHESTS = [
  { at: 10, reward: { items: [{ id: 'gold_coin', n: 300 }, { id: 'golden_box', n: 1 }] } },
  { at: 20, reward: { items: [{ id: 'gold_coin', n: 500 }] } },
  { at: 30, reward: { items: [{ id: 'gold_coin', n: 800 }, { id: 'blackback_fang', n: 1 }], title: 'Dowbrook Banner' } },
];
/** Star condition labels (UI; {v} = the number). */
export const STAR_TEXT = {
  time: 'Win within {v} s', noDown: 'No hero falls', fruit: 'Keep {v}% of the fruit', baskets: 'Lose no basket',
  cart: 'Cart keeps {v}% of its fruit', hits: 'Hit by boar charges at most {v} times', catch: 'Catch the thief within {v} s',
  checkpoint: 'Catch it before checkpoint {v}', riders: 'Defeat {v} Boar Riders', rescue: 'Free your companion within {v} s',
  // Chapters 2-3 (data/story_ch2.js / story_ch3.js)
  rainHits: 'Hit by falling rocks or snow at most {v} times', cages: 'Free every cage within {v} s', carrier: 'Your companion keeps {v}% HP',
  supplies: 'Keep {v}% of the supplies', crates: 'Lose no crate',
};
/** Objective line per stage type (card + room tracker). */
export const TYPE_TEXT = {
  battle: 'Drive the monkeys away', defend: 'Guard the fruit baskets', escort: 'Escort the fruit cart', repair: 'Repair the fence posts',
  survive: 'Survive the boar stampede', chase: 'Catch the bell thief', elite: 'Defeat the Brute Ape', ambush: 'Free your companion',
  gauntlet: 'Climb to Troop Rock', boss: 'Defeat Old Blackback',
};
