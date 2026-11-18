// STORY MODE · Chapter 2 "The White Troop of the Glowing Wood" (docs/design/story_ch2_ch3.md §2). Pure data, Node-safe.
// Same stage format as data/story_ch1.js (read its header) plus:
//   n      = order inside the chapter (1..9: unlock / save logic), num = the number shown on the map pin / card (12..20)
//   mirror = the chapter-1 stage this one mirrors, mul = [HP x, damage x] (data/story_mirror.js: user 2026-10-21 Chapter 2
//            = x5 HP and damage); hpMul / dmgMul are the resulting numbers at act 2 (editable in the Balance Editor)
//   goal   = objective line (else TYPE_TEXT[type]); survive: rain {every, r, dmg, style} + charger (periodic monster id);
//   defend: prop / snatcher; repair: prop ('lantern' | 'brace'); chase: thief / loot; ambush: cages (n) + cageId + caged
//   ('companion' | 'monkeys'); escort: carrier ('companion' = the companion carries a baby monkey, HP x carrierHp);
//   gauntlet: elites (n); boss: arena ('moonpool' | 'camp') + injury (the companion takes the leap for the lead hero).
// White troop monsters: game/story_monsters_ch23.js (wm_*). Thai: i18n/th_story_ch2_ch3.js.
import { mirrorMul } from './story_mirror.js';

export const CH2_ID = 'c2';
const L = (who, text, only) => (only ? [who, text, only] : [who, text]);
const X = 5;   // user 2026-10-21: Chapter 2 = x5 HP AND damage
const mm = (mirror) => Object.assign({ mirror, mul: [X, X] }, mirrorMul(mirror, X, X));   // -> act, hpMul, dmgMul

export const CH2_PROLOGUE = {
  id: 'p', title: 'Prologue: White Fur', th: 'บทนำ: ขนสีขาว',
  lines: [
    L('narrator', 'Three weeks after Thornback Outpost was built... the Chief\'s bell rings in the middle of the night again.'),
    L('chief', 'Hero! The black monkeys are back. But this time they did not steal anything. They are just... shaking.'),
    L('nell', 'The seedlings I planted on the far hill were all pulled out! It was not the black monkeys. They love those trees.'),
    L('narrator', 'Old Blackback limps up to the Outpost fence and slowly lays down his paw. Long white hairs are caught in his claws.'),
    L('odo', 'W-white fur? Monkeys come in white too? I was only just getting used to black ones.'),
    L('chief', 'The Glowing Wood in the west... My great-grandfather told me snow-white monkeys live there. Nobody has ever seen them come down.'),
    L('odo', 'I will go, sir! It is a village soldier\'s duty... even if the monkeys are a new colour.'),
    L('nell', 'I am coming too! If the white monkeys are bullying the black ones, there must be a reason. We have to find out.'),
    L('chief', 'Hero, choose who goes with you once more. Whoever you take into the Glowing Wood... will see it through to the end.'),
  ],
};
export const CH2_EPILOGUE = {
  id: 'e', title: 'Epilogue: Back to Camp', th: 'บทส่งท้าย: พากลับค่าย',
  lines: [
    // ---- branch A: Odo was hurt
    L('narrator', 'Sergeant Odo lies still at the edge of the pool. His green wooden shield is split in two.', 'odo'),
    L('odo', 'Sir... you are all right? Good... A soldier\'s duty... is to stand in front... (cough) ...I think I will lie in front instead.', 'odo'),
    L('lead', 'Do not talk. We are taking you back to camp. Everyone, help me lift him!', 'odo'),
    L('narrator', 'He is much heavier than he looks... mostly the armour. And the moustache.', 'odo'),
    L('chief', 'My honey herb tea cures everything except stubbornness... and Odo has far too much of that.', 'odo'),
    L('odo', 'For twenty years I was the only soldier of Dowbrook. Nobody ever stood beside me... until yesterday.', 'odo'),
    L('odo', 'If this camp can take one more man who is scared of monkeys... may I be one of your heroes?', 'odo'),
    L('lead', 'Friends do not need to ask. Welcome, Odo.', 'odo'),
    L('nell', 'Odo got to be a hero?! That is not fair! ...Next time I am going, and nobody can stop me!', 'odo'),
    // ---- branch B: Nell was hurt
    L('narrator', 'Nell sits against a rock. Her slingshot has fallen from her hand and her left arm hangs down, but she is still trying to smile.', 'nell'),
    L('nell', 'I am fine... it only hurts... a tiny bit... Do not tell Grandpa, okay?', 'nell'),
    L('lead', 'I am definitely telling him. Climb on my back. We are going back to camp.', 'nell'),
    L('chief', 'Nell! My little Nell! ...Hero, thank you for bringing her home.', 'nell'),
    L('nell', 'Grandpa, I was not being naughty. I just did not want anyone to get smashed. Friends are like family, right?', 'nell'),
    L('chief', '(a long sigh) ...Go on, then. Go with them. But you come home for dinner whenever you can.', 'nell'),
    L('nell', 'Yay! Hero, from now on I am a hero in your team. Not a kid you have to look after anymore!', 'nell'),
    L('odo', 'Miss Nell is a hero now! Then for the next mission... I will be her escort, sir. It is my duty!', 'nell'),
    // ---- both: the red hair (Chapter 3 hook)
    L('lead', 'Look at this. The fur stuck in Frostmane\'s wound... it is red, and thicker than any monkey fur we have seen.'),
    L('chief', 'Red... The old ruined city in the east. They used to call it "the Giants\' Seat"... I hope it is only a story.'),
  ],
};

export const CH2_STAGES = [
  { id: 's12', n: 1, num: 12, title: 'Frost at the Forest Edge', th: 'น้ำค้างแข็งที่ชายป่า', type: 'survive', icon: 'paw', rec: 290, x: 0.130, y: 0.272,
    biome: 'forest', ...mm('s1'), count: 1, time: 75, charger: null, rain: { every: 2.5, r: 70, dmg: 8, style: 'snow' },
    goal: 'Survive the snowball rain', waves: [{ wm_club: 4, wm_net: 3 }],
    stars: [{ kind: 'rainHits', v: 4 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 400 }, { id: 'wolf_pelt', n: 4 }, { id: 'glow_moss', n: 3 }], exp: 300, bp: 100 },
    repeatDrops: [['wolf_pelt', 2, 55], ['glow_moss', 1, 45]], enemies: ['wm_club', 'wm_net'],
    lines: {
      intro: [L('narrator', 'At the edge of the Glowing Wood, the pines are heavy with snow. Something is shaking the branches up on the slope.'),
        L('odo', 'Snowballs! They are throwing snowballs! ...Very hard snowballs!', 'odo'), L('nell', 'Watch the shadows on the ground! That is where the snow lands!', 'nell')],
      outro: [L('chief', '(a pigeon arrives with a note) "Be careful. Even the snow listens to that troop." ...My handwriting is getting worse.')],
    } },
  { id: 's13', n: 2, num: 13, title: 'Into the Glowing Wood', th: 'เข้าสู่ป่าเรืองแสง', type: 'battle', icon: 'sword', rec: 315, x: 0.128, y: 0.330,
    biome: 'forest', ...mm('s2'), night: true, count: 1, waves: [{ wm_club: 5, wm_net: 2 }, { wm_ambush: 3, wm_club: 4 }, { wm_wolfrider: 2, wm_ambush: 2, wm_net: 2 }],
    stars: [{ kind: 'time', v: 120 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 430 }, { id: 'glow_moss', n: 4 }, { id: 'mushroom_cap', n: 4 }, { id: 'moon', n: 5 }], exp: 320, bp: 100 },
    repeatDrops: [['mushroom_cap', 2, 55]], enemies: ['wm_club', 'wm_net', 'wm_ambush', 'wm_wolfrider'],
    lines: {
      intro: [L('narrator', 'Under the trees of the Glowing Wood the moonlight cannot reach. Only blue mushrooms glimmer in the dark.'),
        L('odo', 'I am not afraid of the dark, sir. I am afraid of... what is IN the dark. That is slightly different.', 'odo'),
        L('nell', 'Careful! Some of them hide up in the trees. All you see is two eyes blinking!', 'nell')],
      outro: [L('lead', 'They ride wolves here... This troop is nothing like the black monkeys.')],
    } },
  { id: 's14', n: 3, num: 14, title: 'The Elder Face-Tree', th: 'ต้นไม้หน้าคนชรา', type: 'repair', icon: 'shield', rec: 340, x: 0.085, y: 0.375,
    biome: 'forest', ...mm('s4'), night: true, count: 1, posts: 4, prop: 'lantern', goal: 'Light the spore lanterns',
    waves: [{ wm_spear: 3, wm_club: 3, wm_ambush: 2 }],
    stars: [{ kind: 'time', v: 75 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 460 }, { id: 'spider_silk', n: 3 }, { id: 'rune_stone', n: 1 }], exp: 340, bp: 110 },
    repeatDrops: [['spider_silk', 1, 45], ['rune_stone', 1, 15]], enemies: ['wm_spear', 'wm_club', 'wm_ambush'],
    lines: {
      intro: [L('narrator', 'An old twisted tree with a face in its bark. Around it stand four mushroom lanterns, all gone dark.'),
        L('nell', 'Hold Interact at each lantern to light it! The brighter the wood, the harder it is for them to hide.', 'nell'),
        L('odo', 'The tree is looking at me, sir. I am sure of it. ...Lighting the lanterns now!', 'odo')],
      outro: [L('narrator', 'The four lanterns glow soft blue. For a moment, the old tree almost seems to smile.')],
    } },
  { id: 's15', n: 4, num: 15, title: 'The Mushroom Ring', th: 'วงเห็ดเรืองแสง', type: 'chase', icon: 'paw', rec: 365, x: 0.062, y: 0.415,
    biome: 'forest', ...mm('s6'), count: 1, time: 90, thief: 'wm_thief', loot: 'pouch', goal: 'Catch the thief',
    waves: [{ wm_net: 2 }],
    stars: [{ kind: 'catch', v: 60 }, { kind: 'checkpoint', v: 2 }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 500 }, { id: 'silk_thread', n: 4 }, { id: 'elustone', n: 1 }, { id: 'moon', n: 6 }], exp: 360, bp: 110 },
    repeatDrops: [['silk_thread', 2, 50], ['elustone', 1, 10]], enemies: ['wm_thief', 'wm_net'],
    lines: {
      intro: [L('odo', 'My helmet! My NEW helmet! Why does every monkey in the world, of every colour, want my helmet?!', 'odo'),
        L('nell', 'My fruit pouch! The baby black monkey\'s banana is in there! Give it back right now!', 'nell'),
        L('narrator', 'A white monkey dashes into the ring of glowing mushrooms. Catch it before it reaches the far side!')],
      outro: [L('odo', 'Got it back! ...It smells of monkey now. It will always smell of monkey.', 'odo'), L('nell', 'Got it! The banana is a bit squashed, but it is still a banana!', 'nell')],
    } },
  { id: 's16', n: 5, num: 16, title: 'Snow Brute of the Old Roots', th: 'ลิงยักษ์ขนขาวแห่งรากไม้เก่า', type: 'elite', icon: 'skull', rec: 400, x: 0.030, y: 0.470,
    biome: 'forest', ...mm('s7'), count: 1, elite: 'wm_brute', goal: 'Defeat the Snow Brute',
    waves: [{ wm_shield: 3, wm_net: 3, wm_club: 2 }],
    stars: [{ kind: 'time', v: 150 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 650 }, { id: 'troll_hide', n: 3 }, { id: 'beast_horn', n: 2 }], exp: 420, bp: 140 },
    repeatDrops: [['troll_hide', 1, 35], ['beast_horn', 1, 30]], enemies: ['wm_brute', 'wm_shield', 'wm_net', 'wm_club'],
    lines: {
      intro: [L('narrator', 'Among the roots of a giant tree sits a huge white ape with a whole log in its arms. Bark-shield guards stand in front of it.'),
        L('odo', 'Shields of bark! Hit them from the side, like the barrel lids!', 'odo'), L('nell', 'When the big one lifts the log, get out of the circle!', 'nell')],
      outro: [L('lead', 'It dropped the log and ran... toward the waterfall. Their leader must be there.')],
    } },
  { id: 's17', n: 6, num: 17, title: 'Cages in the Moss', th: 'กรงในพงตะไคร่', type: 'ambush', icon: 'shield', rec: 425, x: 0.050, y: 0.585,
    biome: 'forest', ...mm('s8'), count: 1, cages: 3, cageId: 'vine_cage', caged: 'monkeys', goal: 'Free the black monkeys',
    waves: [{ wm_ambush: 3, wm_net: 2, wm_club: 2 }, { wm_shield: 3, wm_spear: 3, wm_club: 2 }],
    stars: [{ kind: 'cages', v: 45 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 560 }, { id: 'ancient_bone', n: 2 }, { id: 'spider_silk', n: 3 }, { id: 'moon', n: 6 }], exp: 400, bp: 130 },
    repeatDrops: [['ancient_bone', 1, 30]], enemies: ['wm_ambush', 'wm_net', 'wm_shield', 'wm_spear'],
    lines: {
      intro: [L('chief', '(by pigeon) Many black monkeys have gone missing... The white troop must be holding them so they cannot go back to the wood.'),
        L('lead', 'Break every cage, and do not let the white troop surround us.')],
      outro: [L('narrator', 'The freed black monkeys scramble up the trees, chattering - and point, all together, toward the waterfall.')],
    } },
  { id: 's18', n: 7, num: 18, title: 'The Lost Little One', th: 'ลูกลิงหลงฝูง', type: 'escort', icon: 'cart', rec: 450, x: 0.185, y: 0.545,
    biome: 'forest', ...mm('s9'), count: 1, time: 160, carrier: 'companion', carrierHp: 2, goal: 'Escort the baby monkey home',
    waves: [{ wm_net: 3, wm_ambush: 2, wm_club: 3, wm_drum: 1, wm_shield: 2 }],
    stars: [{ kind: 'carrier', v: 50 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 600 }, { id: 'magic_ink', n: 2 }, { id: 'glow_moss', n: 5 }], exp: 430, bp: 140 },
    repeatDrops: [['magic_ink', 1, 30]], enemies: ['wm_net', 'wm_ambush', 'wm_drum', 'wm_shield'],
    lines: {
      intro: [L('nell', 'Shh... do not be scared, little one. I will take you to your mum. Hero, clear the way for us!', 'nell'),
        L('odo', 'It is holding on to my moustache very tightly, sir... That is fine. I will sacrifice the moustache for the mission.', 'odo'),
        L('narrator', 'Your companion carries the baby and cannot fight. Keep the white troop away from them!')],
      outro: [L('narrator', 'Across the pool, a black mother monkey grabs her baby and hugs it tight. From the cliff above, a big white shape is watching.')],
    } },
  { id: 's19', n: 8, num: 19, title: 'Climb the Falls', th: 'ปีนน้ำตก', type: 'gauntlet', icon: 'sword', rec: 480, x: 0.160, y: 0.475,
    biome: 'forest', ...mm('s10'), count: 1, elite: 'wm_brute', goal: 'Climb to the Moon Pool',
    waves: [{ wm_club: 4, wm_net: 2, wm_spear: 2 }, { wm_shield: 2, wm_ambush: 2, wm_drum: 1, wm_wolfrider: 2 }, { wm_club: 3, wm_drum: 1, wm_net: 2 }],
    stars: [{ kind: 'time', v: 270 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 700 }, { id: 'iron_ingot', n: 4 }, { id: 'emberstone', n: 1 }, { id: 'golden_box', n: 1 }], exp: 480, bp: 160 },
    repeatDrops: [['iron_ingot', 1, 40], ['emberstone', 1, 10]], enemies: ['wm_club', 'wm_drum', 'wm_wolfrider', 'wm_brute'],
    lines: {
      intro: [L('narrator', 'Three wet ledges lead up beside the falls. No time to rest between them.'),
        L('odo', 'Wet rocks, monkeys, and a waterfall. Three of my least favourite things, sir.', 'odo'),
        L('nell', 'The old drummers make the others faster. Get them first!', 'nell')],
      outro: [L('narrator', 'Above the last ledge, the water falls into a round, silver pool. The Moon Pool.')],
    } },
  { id: 's20', n: 9, num: 20, title: 'Frostmane', th: 'ฟรอสต์เมน ราชาลิงขาว', type: 'boss', icon: 'skull', rec: 520, x: 0.105, y: 0.505,
    biome: 'forest', ...mm('s11'), count: 1, boss: 'frostmane_ape', arena: 'moonpool', injury: true, goal: 'Defeat Frostmane',
    stars: [{ kind: 'time', v: 240 }, { kind: 'noDown' }], stamina: 1,
    firstReward: { items: [{ id: 'gold_coin', n: 1200 }, { id: 'moon_stone', n: 2 }, { id: 'frostmane_tuft', n: 1 }], exp: 650, bp: 250, title: 'Glowwood Warden' },
    repeatDrops: [['moon_stone', 1, 12], ['frostmane_tuft', 1, 6]], enemies: ['frostmane_ape', 'wm_club', 'wm_net', 'wm_drum'],
    lines: {
      intro: [L('narrator', 'In the middle of the pool below the falls, a great white ape stands up. His mane is silver, like frost on a winter morning.'),
        L('mon:frostmane_ape', '(slaps the water twice - it bursts into flakes of ice)'),
        L('lead', 'That is the leader of the white troop. Careful... he is far stronger than Old Blackback.')],
      outro: [L('narrator', 'Frostmane kneels in the water. He watches the little black monkey climb back to its mother... then leads his troop up the falls.'),
        L('narrator', 'On his shoulder, a deep scratch. Caught in it: thick red hair.')],
    } },
];
export const CH2_BY_ID = Object.fromEntries(CH2_STAGES.map((s) => [s.id, s]));
export const CH2_CHESTS = [
  { at: 9, reward: { items: [{ id: 'gold_coin', n: 600 }, { id: 'golden_box', n: 1 }] } },
  { at: 18, reward: { items: [{ id: 'gold_coin', n: 900 }] } },
  { at: 27, reward: { items: [{ id: 'gold_coin', n: 1400 }, { id: 'frostmane_tuft', n: 1 }], title: 'Glowwood Lanterns' } },
];
