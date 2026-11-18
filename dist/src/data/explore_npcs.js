// EXPLORE v2 — the NPC cast (docs/ARCH.md §21). One named NPC per expedition encounter (data/expeditions.js NPCS,
// same ids; the anonymous `villager` encounters have none), met on trips or in story scenes, befriended on the Bonds
// page (game/explore_bonds.js) and, at 100 %, invited to live in the camp (scenes/hub_expedition.js wanderers) where
// each gives a small perk.
// Pure data (Node-safe). All texts are English sources; Thai lives in src/i18n/th_explore_story.js (V9 extra talk
// lines: src/i18n/th_expedition.js).
// V8: the 18 Explore heroes are merged in from data/explore_heroes.js (NPC_ORDER = TOWN_ORDER + HERO_NPC_ORDER).
// V9 (docs/STORY_V9.md §8, §11c): 12 NPCs of Explore Volumes 2-4 (ROSTER_V9, TOWN_ORDER_V9) with 4-pose sheets, fetch
// favours ({type: 'fetch', items: [[id, n], ...]}), the harder BOND_CURVE ('v2'-'v4') and a `loved` gift; plus the
// antagonist `quillan` (noBond: cutscene speaker art only, never in the Bonds list). The V9 NPCs join NPC_ORDER (the
// Bonds list) when V9_BONDS is switched on (needs the bonds logic L3 + Bonds UI U3); QUEST_BY_ID already has their favours.
import { HERO_NPCS, HERO_NPC_ORDER } from './explore_heroes.js';
//
// ---------------------------------------------------------------- SWAPPING AN NPC TO AN EXISTING CHARACTER
// Every NPC draws through its `art` block, so an NPC can later be re-skinned with any existing game character:
//   art: { sprite: 'props/npc_pell', frames: 3, h: 138 }   default: own Codex sheet props/npc_<id>_0..2 (idle, talk, wave),
//                                                            h = camp draw height (sized to Milo's visual bulk)
//   art: { hero: 'garrick' }                                use a hero's frames heroes/garrick_0..3 (+ its skins / size)
//   art: { sprite: 'heroes/skins/sera_shrinemaiden', frames: 4, h: 150 }   any other frame set
// Then change `name` (Latin script; the Thai text may add a reading), `title`, `look`, `story` and the lines — the
// rest (bonds, quests, perks, camp wandering, story scenes) keeps working because everything is keyed by the id.
// The story (data/explore_story.js) refers to NPCs by id ('npc:pell'), so renames flow into every scene automatically.

/** Bond tiers (0-100 %): name + colour. Hearts = floor(pts / 20). */
export const BOND_TIERS = [
  { min: 0, name: 'Stranger', color: '#b8ac98' },
  { min: 20, name: 'Acquaintance', color: '#9ad0ff' },
  { min: 40, name: 'Friend', color: '#7fe07f' },
  { min: 60, name: 'Good Friend', color: '#ffd23f' },
  { min: 80, name: 'Close Friend', color: '#ff9ac0' },
  { min: 100, name: 'Best Friend', color: '#ff6a9a' },
];
/** Bond points per action (game/explore_bonds.js). */
export const BOND_GAIN = { firstMeet: 10, meet: 5, liked: 4, talk: 3, gift: 6, quest: 20, story: 5 };
export const GIFT_COST = 3;          // a gift = 3 of a liked material
export const GIFTS_PER_DAY = 2;      // per NPC per local day
export const TRADE_IN = 5;           // Snik's trade: 5 of a common material -> 1 rare one (once a day)

/** Perks of NPCs living in the camp (snapshotted into every new trip; game/expedition.js perksOf). */
export const PERKS = {
  gold: { name: '+10% Gold Tokens on trips', v: 0.1 },
  gather: { name: '+15% forest, village and beach finds', v: 0.15 },
  exp: { name: '+10% hero EXP from trips', v: 0.1 },
  rare: { name: 'Rare finds +25% more often', v: 0.25 },
  heal: { name: 'Injuries heal twice as fast', v: 0.5 },
  trade: { name: 'Daily trade: 5 common materials -> 1 rare one', v: 1 },
  coast: { name: '+20% loot on the coast', v: 0.2 },
  moon: { name: '+25% Silver Tokens', v: 0.25 },
  time: { name: 'Trips are 10% shorter', v: 0.1 },
  ore: { name: '+12% ore from mines', v: 0.12 },
  hero: { name: 'Joins your party as a PLAYABLE hero', v: 0 },   // V8 hero NPCs (no trip perk: they unlock a hero)
  // V9 NPCs (docs/STORY_V9.md §8; consumers §11f, logic package L5)
  story: { name: 'Story and tale battles give +25% Gold Tokens', v: 0.25 },
  tactics: { name: 'Auto-resolved battles: the party counts +10% power', v: 0.1 },
  feast: { name: 'Every rest stop heals the party +15% more', v: 0.15 },
  drill: { name: 'Manual battle wins give +20% hero EXP', v: 0.2 },
  sail: { name: 'Trips on the Neverdawn Sea are 15% shorter', v: 0.15 },
  calm: { name: 'Cautious parties keep full loot', v: 1 },
  gossip: { name: 'NPC encounters +50% more often, rare visitors twice as likely', v: 0.5 },
  lamp: { name: 'Trips of 60+ minutes get one extra event', v: 1 },
  library: { name: 'Fetch favours need 10% fewer items', v: 0.1 },
  ink: { name: 'Gloom monsters are 10% weaker in auto-resolve', v: 0.1 },
  sketch: { name: 'Dot draws a gift: +1 common material stack on every trip home', v: 1 },
  hush: { name: 'Cautious and Balanced parties avoid 30% more fights', v: 0.3 },
};

/** V9: bond curve per NPC (record `bondCurve`, default 'v1' = Vol 1 townsfolk + V8 heroes). gain multiplies the
 *  meet / liked answer / talk / gift / story points (not favours); giftCost = liked materials per gift; quest = points
 *  per favour; caps [[max %, favours done needed], ...]: max 40 % until favour 1, 70 % until favour 2, 100 % needs 3. */
export const BOND_CURVE = {
  v1: { gain: 1.0, giftCost: 3, quest: 20, caps: null },
  v2: { gain: 0.8, giftCost: 5, quest: 25, caps: [[40, 1], [70, 2], [100, 3]] },
  v3: { gain: 0.7, giftCost: 6, quest: 25, caps: [[40, 1], [70, 2], [100, 3]] },
  v4: { gain: 0.6, giftCost: 8, quest: 25, caps: [[40, 1], [70, 2], [100, 3]] },
};
/** V9: a `loved` gift = ONE item for flat bond points (not scaled by the curve's gain; counts as one of the daily gifts). */
export const LOVED_GAIN = 10;

/** Own Codex sheet props/npc_<id>_0..2; h = camp draw height of the content, sized so the opaque area matches Milo's
 *  (heroes/milo_0 at 108 px in rooms = 147 px in the camp; measured with PIL, see docs/ARCH.md §21). */
const A = (id, h) => ({ sprite: 'props/npc_' + id, frames: 3, h });
/** V9: 4-pose sheets props/npc_<id>_0..3 (0 idle, 1 walk, 2 wave, 3 special); h = fallback camp height (data/eyes.js
 *  EYE_K sets the real size once the sheet is measured). */
const A4 = (id, h) => ({ sprite: 'props/npc_' + id, frames: 4, h });

/**
 * id = the encounter id (data/expeditions.js NPCS). name/title (Latin), look, personality, home (location id), story,
 * likes: materials they love as gifts, likesChoice: the encounter answer they like (0 cautious / 1 balanced /
 * 2 greedy), perk (PERKS key), quests [3] {id, type: bring|explore|win, item/n | loc, text, done, reward:{gold, items}},
 * talk [4 tiers x 2-3 lines] (0-24, 25-49, 50-79, 80-100; a random line of the tier), camp [3 lines] (once living in the camp), color (name plate).
 * V9 records (ROSTER_V9) add: vol (2-4, their map page), bondCurve (BOND_CURVE key), loved (ONE material id: a loved
 * gift, LOVED_GAIN), favours of type 'fetch' {items: [[id, n], ...]} (multi-item, partial hand-ins) and an optional
 * n on 'explore' / 'win' (how many trips / wins, default 1); beat = the story beat that asks for this favour.
 * Their encounters (trip events) live in data/expeditions_v9_text.js NPCS_V9.
 */
export const NPC_ROSTER = {
  // MYTEAM WARLORDS Explore story townsfolk (data/exp_story.js; user 2026-10-30: "ตามเกมเก่า npc มันมาเข้าอยุ่ใน town bons นี่แล้วไปหาของ
  // ให้ด้วย"): met in the story -> they live in the camp, take gifts (hearts) and go gathering their liked materials (game/npc_fetch.js).
  yanbo: {
    name: 'ลุงเกลือ หยานป๋อ', title: 'พ่อค้าเกลือ', art: { sprite: 'npcs/exp_yanbo', frames: 1, h: 146 }, color: '#e8c070', home: 'meadow',
    look: 'พ่อค้าเกลือร่างท้วม หาบถุงเกลือสองข้าง', personality: 'ร่าเริง ขี้บ่น แต่ใจดี', story: 'ลุงเกลือเดินเร่ขายเกลือไปทั่วดินแดนซากุระ รู้ข่าวทุกหมู่บ้าน',
    likes: ['cloth', 'leather', 'silver_ore'], likesChoice: 1, perk: 'gold', quests: [],
    talk: [['เกลือดีๆ ไหม!', 'วันนี้ขายดีจริงๆ ฮ่าๆ'], ['ข่าวเด็ดวันนี้ ต้องฟัง!', 'ลิงพวกนั้นไม่กล้ามาที่ค่ายนี้หรอก'], ['เจ้าเป็นลูกค้าคนโปรดของฉันเลย'], ['ถ้ามีเกวียนใหม่ ฉันจะพาเจ้าไปเที่ยวทั่วแคว้น!']],
    camp: ['เกลือดีๆ ไหมพ่อหนุ่ม!', 'ค่ายนี้คึกคักดีจริง', 'เดินทางไกลอย่าลืมพกเกลือนะ!'],
  },
  heshui: {
    name: 'หลวงจีนเหอสุ่ย', title: 'พระทวนสายน้ำ', art: { sprite: 'npcs/exp_heshui', frames: 1, h: 162 }   /* size now from EYE_K (eye line, data/eyes.js) - h is only the fallback */, color: '#8ac8ff', home: 'wreck',
    look: 'พระหนุ่มหัวโล้น ถือทวนยาว ใส่ประคำ', personality: 'สงบ ใจเย็น ชอบช่วยคน', story: 'หลวงจีนเดินตามสายน้ำไปทั่วแคว้น ช่วยรักษาคนเจ็บ',
    likes: ['herb', 'honeycomb', 'pearl'], likesChoice: 1, perk: 'heal', quests: [],
    talk: [['อามิตาภพุทธ...', 'ใจสงบ ทางก็สว่าง'], ['สายน้ำไม่เคยหยุดไหล คนเราก็เช่นกัน'], ['โยมดูแลคนในค่ายดีมาก'], ['อาตมาจะสวดให้กองทัพของโยมปลอดภัยทุกวัน']],
    camp: ['อามิตาภพุทธ...', 'ขอให้โยมเดินทางปลอดภัย', 'อาตมาแวะมาดูว่าทุกคนสบายดีไหม'],
  },
  huntress: {
    name: 'พรานหญิงหลิงอวี้', title: 'พรานหญิงหยก', art: { sprite: 'npcs/exp_huntress', frames: 1, h: 146 }, color: '#7fd08a', home: 'thicket',
    look: 'พรานหญิงถือธนู ชุดสีเขียวหยก', personality: 'เงียบ เด็ดขาด ภักดี', story: 'หลิงอวี้ล่าสัตว์ในป่าโอ๊กตั้งแต่เด็ก ล้างแค้นให้พ่อด้วยการล้มราชาเสือแผลขาว',
    likes: ['leather', 'monster_fang', 'wood'], likesChoice: 1, perk: 'exp', quests: [],
    talk: [['ป่าสงบแล้ว แต่ข้ายังต้องคอยดู'], ['ธนูของพ่อ ข้าดูแลมันทุกวัน'], ['ถ้าเจอรอยเท้าแปลกๆ บอกข้านะ'], ['ค่ายนี้อบอุ่นเหมือนบ้าน ขอบใจนะ']],
    camp: ['ป่าสงบแล้ว แต่ข้ายังต้องคอยดู', 'ถ้าเจอรอยเท้าแปลกๆ บอกข้านะ', 'ค่ายนี้อบอุ่นดี เหมือนบ้านเลย'],
  },
  merchant: {
    name: 'Pell Copperpot', title: 'Travelling Merchant', art: A('pell', 138), color: '#7fe07f', home: 'meadow',
    look: 'A plump, cheerful merchant with a curly ginger mustache and a backpack piled high with pots.',
    personality: 'Chatty, hopelessly optimistic and always a little bit lost.',
    story: 'Pell has sold pots on every road of the Frontier Wilds, mostly by accident. Since the purple smoke rose, his old routes are full of angry animals, and he gets lost twice as often.',
    likes: ['gold_dust', 'cloth', 'honeycomb'], likesChoice: 1, perk: 'gold',
    quests: [
      { id: 'pell_1', type: 'bring', item: 'wood', n: 5, text: 'My cart wheel cracked on a root! Bring me 5 Wood and I can fix it.', done: 'Good as new! Well, good as slightly used.', reward: { gold: 120 } },
      { id: 'pell_2', type: 'explore', loc: 'harbor', text: 'Could a party carry my letter to Saltwind Harbor? My cousin sells fish there.', done: 'My cousin wrote back! He says the fish are angry too.', reward: { gold: 180, items: [['wooden_box', 1]] } },
      { id: 'pell_3', type: 'bring', item: 'gold_dust', n: 3, text: 'I want to paint my cart gold. Very classy. 3 Gold Dust, please!', done: 'Shiny! Customers will see me from a mile away.', reward: { gold: 300, items: [['lucky_coin', 1]] } },
    ],
    talk: [
      ['Pots, pans, maps that are mostly correct! Buy something?', 'Have you seen a road sign? Any road sign?', 'I got lost on the way here. And on the way to getting lost.'],
      ['You again! My favourite customer. Well, my only customer today.', 'The wolves near Tanglewood chased my cart. I am faster than I look.', 'I sold a map to a captain from another story. He was hunting a giant white whale. Odd fellow.'],
      ['I saved you the best pot. It only leaks a little.', 'Between us, friend, I think this purple smoke is bad for business.', 'Neko keeps asking where I buy my pots. I will never tell. Mostly because I forgot.'],
      ['Best friends get the family discount. That is zero discount, but with a hug!', 'When this is over, let us open a shop together. Copperpot & Friends!'],
    ],
    camp: ['Pots! Pans! Fresh from my cart!', 'Your camp is cozier than any inn I know.', 'I finally found a place I cannot get lost in.'],
  },
  pup: {
    name: 'Kobi', title: 'Brave Wolf Pup', art: A('kobi', 139), color: '#9ad0ff', home: 'thicket',
    look: 'A fluffy blue-grey wolf pup with huge ears, a red bandana and a purple scar on one leg.',
    personality: 'Shy at first, then fiercely loyal. Barks at anything purple.',
    story: 'Kobi\'s pack ran when the Gloom turned the old wolves of Tanglewood wild. The little pup was scratched by a gloom-touched wolf, but the purple mark only made him braver.',
    likes: ['bone', 'leather', 'honeycomb'], likesChoice: 1, perk: 'gather',
    quests: [
      { id: 'kobi_1', type: 'bring', item: 'herb', n: 3, text: 'Kobi keeps licking his scarred paw. 3 Herbs would make a soft bandage.', done: 'Kobi wags so hard he falls over. The paw looks better!', reward: { gold: 100, items: [['pet_treat', 1]] } },
      { id: 'kobi_2', type: 'win', loc: 'thicket', text: 'Kobi growls toward Tanglewood. Win a fight there so the wild wolves stop chasing his family.', done: 'Kobi howls a tiny, proud howl. The thicket is a little safer.', reward: { gold: 200 } },
      { id: 'kobi_3', type: 'explore', loc: 'glimmerwood', text: 'Kobi sniffs a trail toward Glimmerwood. Maybe his pack is hiding there!', done: 'His pack is safe in Glimmerwood! Kobi still wants to stay with you.', reward: { gold: 260, items: [['honey_jar', 1]] } },
    ],
    talk: [
      ['Grr... wuff?', '(Kobi hides behind a log and peeks at you.)', '(Kobi sneezes at you, then pretends it was not him.)'],
      ['Wuff! (Kobi brings you a stick.)', '(Kobi sniffs your boots very carefully.)', 'Wuff wuff! (Kobi drops a slightly chewed bookmark at your feet.)'],
      ['(Kobi rolls over for belly scratches.)', 'Awoo! (He growls at a purple flower, then looks proud.)'],
      ['(Kobi curls up next to you like a warm blanket.)', 'Awooo! (Best friend howl!)', '(Kobi falls asleep on your boots and snores tiny snores.)'],
    ],
    camp: ['Wuff! Wuff!', '(Kobi chases his own tail by the fire.)', 'Awoo! (Kobi guards the camp very seriously.)'],
  },
  hermit: {
    name: 'Old Hob', title: 'Last Apprentice of the Sun Keepers', art: A('hob', 134), color: '#a8c8ff', home: 'glimmerwood',
    look: 'A very old man with a long white beard, a straw hat and a starry blue robe.',
    personality: 'Kind, slow, wise and very fond of tea and long stories.',
    story: 'Hob was the youngest apprentice of the Sun Keepers, who sealed the Gloom under the volcano long ago. He is the last one left, living in a hollow tree in Glimmerwood and watching the stars for omens.',
    likes: ['herb', 'parchment', 'ancient_rune'], likesChoice: 0, perk: 'exp',
    quests: [
      { id: 'hob_1', type: 'bring', item: 'parchment', n: 4, text: 'I must copy the runes of the broken Sun Seal before they fade. 4 Parchment, young one.', done: 'Ah, the old words return to me... Thank you.', reward: { gold: 150, items: [['exp_scroll', 1]] } },
      { id: 'hob_2', type: 'explore', loc: 'moonwell', text: 'The Moonwell remembers the Keepers. Send a party there, and listen for an old song.', done: 'They heard the song? Then the Moonwell still dreams of us.', reward: { gold: 220 } },
      { id: 'hob_3', type: 'bring', item: 'ancient_rune', n: 2, text: 'Two Ancient Runes would let me write one last Keeper\'s charm. For you.', done: 'There. Now you are a little bit of a Sun Keeper too.', reward: { gold: 320, items: [['exp_tome', 1]] } },
    ],
    talk: [
      ['Hm? A visitor? Sit, sit. The tea is almost warm.', 'The stars have been restless lately.', 'This world is a library of stories, young one. Ours is only one shelf.'],
      ['When I was young, the Keepers sang the sun up every morning.', 'Patience is a kind of magic. A slow one.', 'The Gloom smudges the ink of old tales. The Keepers called it "the purple blot".'],
      ['You remind me of my old master. She was also always in a hurry.', 'I knew the Ember Dragon when it was gentle. It liked lullabies.', 'Tea tastes better when shared. So do stories. So does worrying.'],
      ['I am old, but with friends like you, the Keepers are not gone.', 'Promise me you will keep looking at the stars, friend.'],
    ],
    camp: ['Your campfire hums like the old temple fires.', 'Tea, anyone? It is mostly herbs.', 'The stars are calmer over this camp.'],
  },
  fortune: {
    name: 'Madame Mist', title: 'Seer of the Wreck', art: A('mist', 146), color: '#d0a0ff', home: 'wreck',
    look: 'A graceful seer with lavender hair, a starry purple hood and a glowing crystal ball.',
    personality: 'Mysterious, playful and a little dramatic. Always knows more than she says.',
    story: 'Mist lives in the captain\'s cabin of the wrecked Golden Gull, where the fog is thickest. Her crystal ball has shown her the same dark dream every night since the smoke began: a heart of purple fire.',
    likes: ['moon_stone', 'pearl', 'crystal_shard'], likesChoice: 2, perk: 'rare',
    quests: [
      { id: 'mist_1', type: 'bring', item: 'pearl', n: 2, text: 'My crystal ball is cloudy. Two Pearls, polished by the sea, would clear it.', done: 'Ooh, now I can see... your future. It has snacks in it.', reward: { gold: 160 } },
      { id: 'mist_2', type: 'explore', loc: 'wreck', text: 'Something knocks inside the wreck at night. Send a party to look, if you dare.', done: 'Only a crab with a drum. How disappointing... and adorable.', reward: { gold: 220, items: [['star_shard', 3]] } },
      { id: 'mist_3', type: 'bring', item: 'moon_stone', n: 1, text: 'One Moonstone, and I will read the deepest secret of the Gloom for you.', done: 'The Gloom is not a monster... it is a hunger. Remember that.', reward: { gold: 300, items: [['elixir_luck', 1]] } },
    ],
    talk: [
      ['I knew you would come. I always know. Mostly.', 'The fog likes you. That is either good or very bad.', 'My crystal ball shows... a library? Endless shelves of glowing books. How curious.'],
      ['Your aura is... orange today. Did you eat something spicy?', 'The cards say you will find something shiny soon.', 'Pick a card. Any card. ...Ah. The Snack card. Very rare.'],
      ['I do not need my crystal ball to see that you are a good friend.', 'I once saw a dragon cry in my dreams. It was not angry. It was sad.'],
      ['The future is bright, darling. I checked twice.', 'Stay close, friend. Even seers get lonely in the fog.', 'I peeked at the last page of your story, darling. I will not tell. But you will smile.'],
    ],
    camp: ['The stars over this camp are very well behaved.', 'I foresee... a delicious dinner.', 'Shh. The fire is telling me a story.'],
  },
  elder: {
    // STORY mode: Chief Alder leads Dowbrook now; Maple is his wife (docs/design/story_territory_worldboss.md Q2)
    name: 'Granny Maple', title: "Keeper of Dowbrook's Tales", art: A('maple', 154), color: '#ffb070', home: 'meadow',
    look: 'A short, energetic grandmother with a white bun, round glasses and a trusty rolling pin.',
    personality: 'Warm, bossy and fearless. Feeds everyone. Has bonked a troll once.',
    story: "Granny Maple is the wife of Seera and the Keeper of Dowbrook's Tales. She has baked a pie for every one of her forty years in the village. Her grandmother told her the legend of the Sun Seal, and she is the only one left who remembers it.",
    likes: ['honeycomb', 'herb', 'wood'], likesChoice: 2, perk: 'heal',
    quests: [
      { id: 'maple_1', type: 'bring', item: 'honeycomb', n: 3, text: 'My famous honey pie needs 3 Honeycomb. The bees are too angry to get close!', done: 'Here, a slice for every hero. No, you may not have two. Fine, two.', reward: { gold: 120, items: [['apple_pie', 2]] } },
      { id: 'maple_2', type: 'win', loc: 'meadow', text: 'Those pie bandits are back! Win a fight in Dowbrook and teach them some manners.', done: 'Ha! They ran off so fast they dropped their spoons.', reward: { gold: 220 } },
      { id: 'maple_3', type: 'bring', item: 'herb', n: 6, text: 'Winter is coming. 6 Herbs for my medicine shelf, dear?', done: 'Now nobody in Dowbrook will catch a cold. Or a curse!', reward: { gold: 300, items: [['grand_stamina_potion', 1]] } },
    ],
    talk: [
      ['You look skinny. Have you eaten? Eat.', 'In my day, adventurers wiped their boots before walking into a village.', 'Heroes from a storybook, are you? Well, storybook heroes still wipe their boots.'],
      ['My rolling pin has seen more battles than most knights.', 'The bees used to be so gentle. This smoke is making everyone grumpy.', 'I bonked a troll once. He apologised. We still swap pie recipes.'],
      ['You are a good egg. A well-boiled good egg.', 'My grandmother said the Sun Keepers smelled of cinnamon. I believe it.', 'Every story needs a granny with a rolling pin. I am happy to be yours.'],
      ['You are family now. That means you help with the dishes.', 'I am so proud of you, dear. Now eat your pie.'],
    ],
    camp: ['Who wants pie? Everybody wants pie.', 'This camp needs more blankets. I am knitting some.', 'Wipe your boots, heroes!'],
  },
  goblin: {
    name: 'Snik', title: 'Goblin Peddler', art: A('snik', 142), color: '#9be04a', home: 'quarry',
    look: 'A small green goblin with brass earrings, a gold tooth and a coat full of pockets.',
    personality: 'Sly, greedy, nervous and secretly very kind.',
    story: 'Snik ran away from the Gloomfang goblins because they never shared the shiny things. He trades junk at Pebblerock Quarry and is hiding a terrible secret about a glowing stone.',
    likes: ['gold_dust', 'sand_glass', 'crystal_shard'], likesChoice: 2, perk: 'trade',
    quests: [
      { id: 'snik_1', type: 'bring', item: 'copper_ore', n: 4, text: 'Snik is making a shiny copper crown. For Snik. 4 Copper Ore, yes?', done: 'Snik is king now! King of... this rock. Thank you!', reward: { gold: 130, items: [['key_bronze', 1]] } },
      { id: 'snik_2', type: 'explore', loc: 'lair', text: 'Snik left his lucky spoon in Gloomfang Lair. Too scary for Snik. You go?', done: 'The lucky spoon! Snik will never let it go again. Ever.', reward: { gold: 240 } },
      { id: 'snik_3', type: 'bring', item: 'crystal_shard', n: 3, text: 'Last deal: 3 Crystal Shards, and Snik gives you his best secret stash.', done: 'Snik\'s stash! Snik never shared it with anybody. Only friend.', reward: { gold: 350, items: [['silver_box', 1], ['key_silver', 1]] } },
    ],
    talk: [
      ['Shiny things! Cheap! Mostly not stolen!', 'Snik does not know anything about any glowing stone. Nope.', 'Snik found a book with a goblin hero in it. Snik is reading it very slowly.'],
      ['You is not so bad, for a big-folk.', 'Snik counts his buttons every night. Forty-two. Always forty-two.', 'Snik traded with Neko once. Neko won. Snik respects Neko.'],
      ['Snik trusts you. A little. A medium amount.', 'Gloomfang goblins never shared. You share. Snik likes sharing.', 'Button count today: forty-three! Snik thinks you put one there. Snik is not crying.'],
      ['Friend! Snik\'s first friend! Snik gives you a button. The best button.', 'Snik will guard your camp. From other goblins. And from bad smells.'],
    ],
    camp: ['Snik is not stealing, Snik is borrowing forever.', 'Trade? Trade! Snik has deals!', 'This camp has so many shiny things...'],
  },
  fisher: {
    name: 'Marlo', title: 'Old Fisherman', art: A('marlo', 157), color: '#ffd23f', home: 'harbor',
    look: 'A weathered fisherman in a yellow raincoat with a white stubble beard and a fishing rod.',
    personality: 'Calm, grumbly, full of sea stories that might even be true.',
    story: 'Marlo has fished the Saltwind waters for sixty years. He was a deckhand on the Golden Gull the night it sank, and he swears a purple light pulled the ship onto the rocks.',
    likes: ['seashell', 'coral', 'wood'], likesChoice: 1, perk: 'coast',
    quests: [
      { id: 'marlo_1', type: 'bring', item: 'wood', n: 6, text: 'My boat has more holes than a net. 6 Wood would patch her up.', done: 'She floats! Mostly. Thank you, landlubber.', reward: { gold: 130 } },
      { id: 'marlo_2', type: 'explore', loc: 'wreck', text: 'Take a party to the Golden Gull. My old captain\'s compass is still aboard.', done: 'The captain\'s compass... it still points home. Thank you.', reward: { gold: 220, items: [['pearl', 1]] } },
      { id: 'marlo_3', type: 'bring', item: 'coral', n: 4, text: 'My granddaughter collects Red Coral. 4 pieces would make her week.', done: 'She will be so happy. You have a kind heart for a hero.', reward: { gold: 300, items: [['bubbling_tonic', 2]] } },
    ],
    talk: [
      ['Hmph. The fish are biting. The tourists too.', 'Watch the tide, youngster. It never watches you.', 'Hmph. Another hero. The sea has seen plenty. Most of them could not swim.'],
      ['Caught a fish this big once. No, bigger.', 'The sea has been restless since the smoke came.', 'Saw a pirate in a red coat bailing out a leaky boat. Called himself the Sea Fox. Hmph.'],
      ['The Golden Gull was a fine ship. Something purple took her.', 'You remind me of my old captain. Brave, and a bit daft.', 'My granddaughter wants to be a hero from your big book. I told her to learn knots first.'],
      ['You are always welcome on my boat, friend.', 'Sixty years at sea and I never had a crew like you.'],
    ],
    camp: ['No sea here, but the fire is nice.', 'Anyone want to hear about the giant squid? No? Well, it was giant.', 'I miss the waves. I like the company more.'],
  },
  spirit: {
    name: 'Lumi', title: 'Moon Spirit of the Moonwell', art: A('lumi', 149), color: '#bfefff', home: 'moonwell',
    look: 'A small floating spirit girl of pale moonlight with a golden crescent hairpin.',
    personality: 'Gentle, curious, a little fragile, giggles at fireflies.',
    story: 'Lumi was born from the moonlight the Sun Keepers poured into the Moonwell. The Gloom is drinking her light, and she grows fainter every night.',
    likes: ['moon_stone', 'glow_moss', 'herb'], likesChoice: 0, perk: 'moon',
    quests: [
      { id: 'lumi_1', type: 'bring', item: 'glow_moss', n: 4, text: 'The Moonwell is so dark... 4 Glow Moss would make it feel like home again.', done: 'It glows! It glows! Thank you, thank you!', reward: { gold: 140 } },
      { id: 'lumi_2', type: 'explore', loc: 'frostvein', text: 'My sister-light sleeps under the frozen lake. Will someone say hello to her?', done: 'She said hello back! I felt it, like a little chime.', reward: { gold: 240, items: [['feather_bundle', 1]] } },
      { id: 'lumi_3', type: 'bring', item: 'moon_stone', n: 2, text: 'Two Moonstones, and I can stay bright even far from the well.', done: 'Now I can visit your camp! If you want me to...', reward: { gold: 320, items: [['feather_bundle', 2]] } },
    ],
    talk: [
      ['Oh! You can see me? Most people only see a glow.', 'Shh... the moon is listening.', 'Are you from the big book with all the heroes? It glows like the moon!'],
      ['Fireflies are tiny moons. Did you know?', 'I feel a little brighter when you visit.', 'I tried to catch a falling star. It caught me instead. We are friends now.'],
      ['The Gloom is cold and hungry. You are warm.', 'I wrote you a song. It goes: lalala... I forgot the rest.'],
      ['You are my favourite person under the moon!', 'Wherever you go, I will shine a little for you.', 'When I am with you, the Gloom feels very far away.'],
    ],
    camp: ['The campfire and the moon are friends now.', 'Hee hee, the fireflies came to visit!', 'I am glowing so much here!'],
  },
  rivals: {
    name: 'Ragna', title: 'Captain of the Rusty Swords', art: A('ragna', 150), color: '#ff7a5a', home: 'ruins',
    look: 'A cocky red-haired swordswoman in rust-red armour with a huge rusty greatsword.',
    personality: 'Bold, loud, competitive, secretly honourable. Hates losing, loves a good fight.',
    story: 'Ragna leads the Rusty Swords, treasure hunters who arrived in the Wilds first and want to stay first. She came for the gold of the Sun Ruins, but she cannot stand watching monsters hurt villages.',
    likes: ['iron_ore', 'monster_fang', 'leather_strap'], likesChoice: 2, perk: 'time',
    quests: [
      { id: 'ragna_1', type: 'win', loc: 'ruins', text: 'Bet you cannot win a fight at the Old Sun Ruins faster than my crew. Prove me wrong!', done: 'Fine, fine, you won. This time. Rematch soon!', reward: { gold: 180 } },
      { id: 'ragna_2', type: 'bring', item: 'monster_fang', n: 5, text: 'My crew needs trophies for our new banner. 5 Monster Fangs!', done: 'Now that is a banner! The Rusty Swords salute you.', reward: { gold: 240, items: [['elixir_might', 1]] } },
      { id: 'ragna_3', type: 'win', loc: 'lair', text: 'Gloomfang Lair is the toughest place around. Win a fight there and you are one of us.', done: 'You are an honorary Rusty Sword now. Do not tell my crew I said that.', reward: { gold: 380, items: [['elixir_swift', 1]] } },
    ],
    talk: [
      ['Out of my way, rookies. This treasure is ours!', 'You call that a sword? Mine is rustier. I mean, better.', 'Heard you lot came out of some fancy Chronicle of Heroes. Never heard of it. Not jealous.'],
      ['Not bad. Not good either. Not bad.', 'The Rusty Swords never back down. We sometimes step sideways.', 'My crew lost a bet to your crew. We are calling it a draw. A loud draw.'],
      ['You fight well. For a camp full of snack-eaters.', 'I saw what the Gloom did to Dowbrook\'s fields. That makes me angry.'],
      ['Partners? Partners. Do not get mushy about it.', 'If anyone threatens this camp, they answer to my greatsword.', 'Rematch next week? Not because I care. Because I want to win.'],
    ],
    camp: ['Who wants a sparring match? Anyone? Cowards!', 'This camp is not bad. Needs more weapons.', 'Rusty Swords, assemble! ...Just me today.'],
  },
  dwarf: {
    name: 'Grumbo', title: 'Exiled Forge Master', art: A('grumbo', 155), color: '#d8a070', home: 'mines',
    look: 'A stout, grumpy dwarf with a braided beard, a candle helmet and an enormous pickaxe.',
    personality: 'Grumpy, stubborn, proud of his craft, soft as butter underneath.',
    story: 'Grumbo was the forge master of Emberforge until the Gloom drove the dwarves out of their volcano forge. Now he digs in the Copperpick Mines and grumbles about the good old days.',
    likes: ['iron_ore', 'coal', 'obsidian_chunk'], likesChoice: 1, perk: 'ore',
    quests: [
      { id: 'grumbo_1', type: 'bring', item: 'iron_ore', n: 8, text: 'Bah. If ye want my help, bring me 8 Iron Ore. Proper ore, mind.', done: 'Hmph. Decent ore. For surface folk.', reward: { gold: 160, items: [['miners_pickaxe', 1]] } },
      { id: 'grumbo_2', type: 'explore', loc: 'ember', text: 'Get a party to the Emberforge Crater. I need to know if my old anvil still stands.', done: 'Still standing... the old girl still stands. (sniff) Dust in me eye.', reward: { gold: 260 } },
      { id: 'grumbo_3', type: 'bring', item: 'obsidian_chunk', n: 4, text: '4 Obsidian Chunks and I forge ye something special. Do not ask what. Surprise.', done: 'Here. A proper tool. Dwarf-made. Do not lose it.', reward: { gold: 360, items: [['miners_pickaxe', 3]] } },
    ],
    talk: [
      ['Bah. What do ye want?', 'Mind the tunnel. And yer head. Mostly yer head.', 'Bah. Books, books, books. Give me a good rock any day.'],
      ['Ye dig like a rabbit. A clumsy rabbit.', 'Copper today. Copper yesterday. Copper forever. Bah.', 'Durgan banished me over a HAT. A hat! ...It was a very ugly hat.'],
      ['Ye are alright, for surface folk.', 'My forge in the volcano... I miss her every day.', 'Ye swing that pickaxe better now. Still like a rabbit. A strong rabbit.'],
      ['If anyone asks, I tolerate ye. Just between us... ye are family.', 'I would forge ye a crown if ye wanted. Ye do not want? Good.'],
    ],
    camp: ['Bah. Nice fire. Could be hotter.', 'Who sharpened this axe? Terrible. I will fix it.', 'Hmph. I like it here. Do not tell anyone.'],
  },
};

/** V9: the 12 NPCs of Explore Volumes 2-4 + the antagonist (docs/STORY_V9.md §8). Same shape as the townsfolk above. */
const ROSTER_V9 = {
  // ---------------------------------------------------------------- Volume 2 · The Three Kingdoms
  wen: {
    name: 'Old Wen', title: 'Storyteller of the Saga', art: A4('wen', 140), color: '#e8c070', home: 'greenwater', vol: 2, bondCurve: 'v2',
    look: 'A skinny old storyteller with a long thin white beard, a tall black scholar hat, a faded blue robe covered in ink spots, a little hand drum on his hip and a scroll half blotted with violet ink.',
    personality: 'Dramatic, kind and forgetful. Lives for cliffhangers. Narrates everything, even his own breakfast.',
    story: 'Wen is the saga\'s own storyteller: he has told the tale of the three brothers ten thousand times in tea houses and village squares, and he knows (dimly) that it is a story. Since the oath page was blotted, the words on his scroll turn violet and slip away, and every night he tells it a little less well.',
    likes: ['parchment', 'magic_ink', 'ink_stone'], loved: 'torn_page', likesChoice: 0, perk: 'story',
    quests: [
      { id: 'wen_1', type: 'fetch', items: [['torn_page', 3], ['parchment', 10]], beat: 'v2_grey', text: 'The oath page was torn to pieces and scattered by the Gloom. Find me 3 Torn Pages, and 10 Parchment to copy them onto, and I will read you what is left.', done: 'Ahh... \'born on different days...\' The rest is ink. But a beginning is enough to begin!', reward: { gold: 400, items: [['exp_scroll', 1]] } },
      { id: 'wen_2', type: 'win', loc: 'endless_field', n: 1, text: 'Every dawn the Endless Battlefield starts over. Win one fight there, and the page will have to remember it.', done: 'It held! A tiny scratch of a new sentence. Ha! The saga MOVES!', reward: { gold: 550, items: [['elixir_wisdom', 1]] } },
      { id: 'wen_3', type: 'fetch', items: [['ink_stone', 5], ['magic_ink', 6]], text: 'My scroll is almost blank. Inkstone and Magic Ink, and I will write the saga out again from the very first line.', done: 'There. Every word, every hero... and a new chapter at the end, about a Reader. I hope you do not mind.', reward: { gold: 700, items: [['exp_tome', 1]] } },
    ],
    talk: [
      ['Sit, sit! Shall I tell you how the saga begins? It begins with a peach.', 'And THEN... hm. And then what? Oh dear, the ink took it.'],
      ['A good story needs three things: heroes, trouble and a dumpling break.', 'You are not in my scroll. Yet you are in my story. Curious!'],
      ['I told the bridge story last night. The children roared like Zhang Fei. One fell off his stool.', 'Every storyteller dreams of one listener who stays to the end. You stay.'],
      ['When your saga is told, I shall tell it first. And best. And loudest.', 'Thank you, Reader. You gave an old storyteller his ending back.'],
    ],
    camp: ['Gather round! Tonight: the Reader and the Purple Dragon!', 'Your camp has excellent acoustics.', 'Shh! The best part is coming!'],
  },
  lanying: {
    name: 'Lan Ying', title: 'The Sleeping Phoenix', art: A4('lanying', 140), color: '#7fd0c8', home: 'sleeping_hill', vol: 2, bondCurve: 'v2',
    look: 'A young strategist with long black hair in a loose bun held by a jade pin, sleepy half-closed eyes, a white-and-teal robe with very wide sleeves, a white crane-feather fan and a tiny pillow tied to her back.',
    personality: 'Brilliant, lazy and unbothered. Speaks in calm riddles, plans ten moves ahead, falls asleep mid-sentence.',
    story: 'The cleverest mind in the saga, and she knows it, and she would rather nap. When the war stopped ending she decided there was no point getting up until somebody came to ask properly. Three times.',
    likes: ['silk_thread', 'herb', 'sakura_petal'], loved: 'star_dust', likesChoice: 0, perk: 'tactics',
    quests: [
      { id: 'lanying_1', type: 'fetch', items: [['cloth', 25], ['bamboo', 30], ['wood', 20]], beat: 'v2_wind', text: 'To borrow the east wind I need an altar of bamboo, and straw boats of wood and cloth to \'borrow\' the enemy\'s arrows. 25 Cloth, 30 Bamboo, 20 Wood. Wake me when it is ready.', done: 'Zzz... oh. It is ready? Then the wind will come at midnight. It always does what I say. Eventually.', reward: { gold: 600, items: [['elixir_swift', 1]] } },
      { id: 'lanying_2', type: 'win', loc: 'endless_field', n: 2, text: 'A plan is only a dream until it wins twice. Win two battles on the Endless Battlefield.', done: 'Twice. Now it is a strategy. Three times would be showing off.', reward: { gold: 650 } },
      { id: 'lanying_3', type: 'fetch', items: [['star_dust', 2], ['silk_thread', 15]], text: 'My fan is tired. Two Star Dust and some silk, and I shall fan the clouds themselves.', done: 'One wave, and the clouds step aside. Very useful for napping in the sun.', reward: { gold: 800, items: [['elixir_luck', 1]] } },
    ],
    talk: [
      ['Mm. You are the third visitor today. Or the first, three times.', 'Shh. I am thinking. With my eyes closed. It is very advanced.'],
      ['Every battle is won before it starts. Usually while I am asleep.', 'Zhang Fei wanted to burn my cottage. I will remember that. In a strategy.'],
      ['I made a plan for your next trip. Then I napped. The plan is still good.', 'Old Hob and I watch the stars together. He talks. I sleep. It is perfect.'],
      ['For you, I will stay awake a whole afternoon. Do not get used to it.', 'Ten thousand plans, and the best one was opening my door to you.'],
    ],
    camp: ['Wake me if the sky falls. Actually, wake me after.', 'Your campfire is the perfect napping temperature.', 'I moved the tents. Now the wind brings the soup smell straight to my pillow.'],
  },
  bao: {
    name: 'Auntie Bao', title: 'Dumpling Master of Greenwater', art: A4('bao', 140), color: '#ff9a6a', home: 'greenwater', vol: 2, bondCurve: 'v2',
    look: 'A round, rosy-cheeked auntie with her hair in two buns tied with red ribbons, a red apron with a dumpling pattern, flour on her cheeks and a tall stack of steaming bamboo baskets in her arms.',
    personality: 'Loud, generous and ferociously competitive. Feeds everyone. Has declared war on Granny Maple\'s pies.',
    story: 'Auntie Bao has fed every hero of the saga at least once, mostly against their will. Since the ink soldiers came her stall is the only warm place left in Greenwater, and she fights them off with a rolling pin. She has heard about a grandmother in another book who makes "pies", and she does not like the sound of it.',
    likes: ['herb', 'honeycomb', 'bamboo'], loved: 'moon_stone', likesChoice: 2, perk: 'feast',
    quests: [
      { id: 'bao_1', type: 'fetch', items: [['bamboo', 12], ['herb', 10]], beat: 'v2_visit2', text: 'You want to wake a strategist? You need my Wake-Up Dumplings! 12 Bamboo for the steamers, 10 Herbs for the filling. Hop hop!', done: 'Smell that! Nobody sleeps through Auntie Bao\'s dumplings. NOBODY!', reward: { gold: 350, items: [['dumpling', 3]] } },
      { id: 'bao_2', type: 'win', loc: 'greenwater', n: 1, text: 'Those straw-hat rebels stole my buns AGAIN. Win a fight in Greenwater and bring back my honour. And my buns.', done: 'Ha! They dropped the buns AND their hats. I will wear one. It is a nice hat.', reward: { gold: 450 } },
      { id: 'bao_3', type: 'fetch', items: [['honeycomb', 15], ['sakura_petal', 15], ['herb', 10]], text: 'Mooncakes for the Peach Garden festival! And one pie. For that Maple woman. To show her how it is done.', done: 'She tasted it. She said \'not bad\'. NOT BAD! That is a declaration of WAR. A delicious war.', reward: { gold: 600, items: [['moon_cake', 3]] } },
    ],
    talk: [
      ['Too skinny! Eat! EAT!', 'Dumplings: two coppers. For heroes: one. For skinny heroes: free.'],
      ['My rolling pin has knocked out eleven ink soldiers. I keep count on the handle.', 'You heard about this \'Granny Maple\'? Hmph. Pie. What is pie? A sad dumpling!'],
      ['I saved you the crispy ones. Do not tell anybody.', 'Maple sent me a pie by parrot. ...It was good. I HATE that it was good.'],
      ['You are family now. Family washes the steamers.', 'Maple and I are opening a shop together. \'Pies and Dumplings.\' We fight about the name every day.'],
    ],
    camp: ['Dumplings! Get them while they are hot!', 'Who left the steamer on the fire? ...It was me. It is fine.', 'Maple! MAPLE! Come taste this and admit defeat!'],
  },
  momo: {
    name: 'Momo', title: 'The Kung-Fu Red Panda', art: A4('momo', 140), color: '#ff7a3a', home: 'jade_gate', vol: 2, bondCurve: 'v2',
    look: 'A small red panda standing upright in a tiny black kung-fu outfit with a red sash and headband, holding a bamboo staff taller than himself, a big fluffy ringed tail and fierce, very determined eyes.',
    personality: 'Brave, clumsy and loud. Shouts the names of his moves. Has decided Zhang Fei is his master; Zhang Fei has not agreed.',
    story: 'Momo grew up on the walls of Jade Gate City, listening to tales of the roaring general who held a bridge alone. When ink soldiers besieged the city he trained every day with a broom. Now his hero has walked out of the stories and into his city, and Momo is NOT letting him leave without a lesson.',
    likes: ['bamboo', 'honeycomb', 'leather_strap'], loved: 'beast_horn', likesChoice: 2, perk: 'drill',
    quests: [
      { id: 'momo_1', type: 'fetch', items: [['bamboo', 15], ['leather', 6]], text: 'Momo needs a REAL training dummy! 15 Bamboo and 6 Leather. Hi-YAH!', done: 'Momo punched the dummy one hundred times! The dummy is fine. Momo\'s paws are not.', reward: { gold: 300, items: [['stamina_cookie', 2]] } },
      { id: 'momo_2', type: 'win', loc: 'jade_gate', n: 2, text: 'Momo\'s first real battle! Win two fights at Jade Gate with Momo watching. From behind you. Bravely.', done: 'Did you see Momo? Momo shouted VERY loudly. That counts as helping!', reward: { gold: 450 } },
      { id: 'momo_3', type: 'fetch', items: [['iron_ore', 15], ['leather_strap', 10], ['beast_horn', 2]], text: 'Momo wants a spear like Master Fei\'s! A small spear. For a small hero.', done: 'The Little Tiger Spear! Master Fei patted Momo\'s head! Momo will never wash this head again!', reward: { gold: 650, items: [['elixir_might', 1]] } },
    ],
    talk: [
      ['HALT! Momo is guarding this road! ...Okay, you may pass.', 'Hi-YAH! That was the Crane Kick. It needs work.'],
      ['Master Fei says Momo is \'not a student\'. That means Momo is a GENIUS student.', 'Momo eats bamboo for strength. And honey for happiness.'],
      ['Momo practised the Bridge Roar. Three birds fell out of a tree. Sorry, birds.', 'You are a good teacher. You are also a good place to hide behind.'],
      ['Momo will protect you forever! Starting after this nap.', 'When Momo grows up, Momo will be a hero like you. Momo is growing fast. Look. LOOK.'],
    ],
    camp: ['Hi-YAH! Morning training!', 'Momo challenged Morgash. Morgash said \'later\'. Momo will wait.', 'Master Fei snores like a tiger. Momo is learning to snore too.'],
  },
  // ---------------------------------------------------------------- Volume 3 · The Neverdawn Sea
  saffron: {
    name: 'Captain Saffron Gale', title: 'Captain of the Dawnchaser', art: A4('saffron', 140), color: '#ffb03a', home: 'driftwood_port', vol: 3, bondCurve: 'v3',
    look: 'A confident pirate captain with wind-blown saffron-orange hair in a thick braid, a tricorn hat with a golden sun badge and a long white gull feather, a teal captain\'s coat with brass buttons, a brass spyglass at her belt and a curved cutlass.',
    personality: 'Bold, warm, bossy and dramatic. Laughs in storms. Pretends to be annoyed by Rook, her biggest fan, and secretly loves it.',
    story: 'The heroine of the Sky-Sea Chronicles, the captain who races the sunrise. A hundred pages ago her first mate Corwin turned into Captain Neverdawn, shrank her into a ship in a bottle and left her in the Graveyard of Ships. She has been very small and very angry ever since.',
    likes: ['pearl', 'silk_thread', 'sea_glass'], loved: 'pearl', likesChoice: 2, perk: 'sail',
    quests: [
      { id: 'saffron_1', type: 'fetch', items: [['wood', 40], ['oak_plank', 20], ['silk_thread', 15]], beat: 'v3_uncorked', text: 'The Dawnchaser is in pieces. Hull, deck and sails: 40 Wood, 20 Oak Planks, 15 Silk Thread. Bring them in any order. I am not picky. I am VERY picky.', done: 'She floats! She shines! The Dawnchaser, racing the sunrise again!', reward: { gold: 700, items: [['elixir_swift', 1]] } },
      { id: 'saffron_2', type: 'fetch', items: [['coal', 20], ['iron_ingot', 8]], text: 'A ship without cannons is a very fancy raft. 20 Coal for powder, 8 Iron Ingots for the guns.', done: 'BOOM! Ha! Harok cried a little. Happy tears. Gunner tears.', reward: { gold: 750 } },
      { id: 'saffron_3', type: 'win', loc: 'wreck_graveyard', n: 2, text: 'Every ship in the Graveyard was a crew like ours. Win two fights there and set their ghosts free.', done: 'Listen... the ghosts are singing a shanty. They are going home.', reward: { gold: 900, items: [['lucky_coin', 1]] } },
    ],
    talk: [
      ['Captain Saffron Gale. You may have heard of me. You have DEFINITELY heard of me.', 'If you are seasick, do it over the left side. The right side is for dramatic poses.'],
      ['Your Rook asked me to sign his hat. Then his boots. Then his face.', 'Corwin brought me tea at every dawn. ...There have not been many dawns lately.'],
      ['You sail like you were born on a deck. A wobbly deck. But a deck.', 'A captain is only as good as her crew. Mine is very good and very loud.'],
      ['Wherever your story goes, Reader, the Dawnchaser will race to meet it.', 'You gave my saga its sunrise back. Captains do not forget.'],
    ],
    camp: ['All hands! ...Oh, it is a camp. All feet, then!', 'Rook, stop copying my hat. ...Fine. It suits you.', 'I miss the sea. I like your fire. The fire is winning today.'],
  },
  shellby: {
    name: 'Shellby', title: 'The Island That Snores', art: A4('shellby', 140), color: '#7fd08a', home: 'shellby', vol: 3, bondCurve: 'v3',
    look: 'A big, old, gentle sea turtle standing upright with round spectacles, a striped sleeping cap and a driftwood walking stick; on top of his shell sits a tiny village: two little huts, a palm tree and a miniature lighthouse.',
    personality: 'Slow... very... slow. Kind, wise, sleepy, funny without trying.',
    story: 'Shellby has carried a village on his back for four hundred years. He wakes every morning with the sun, so when the sun stopped rising he simply never woke up. His villagers have tiptoed around his snores for a hundred pages.',
    likes: ['seashell', 'herb', 'coral'], loved: 'coral', likesChoice: 0, perk: 'calm',
    quests: [
      { id: 'shellby_1', type: 'fetch', items: [['seashell', 20], ['herb', 12], ['honeycomb', 6]], beat: 'v3_turtle', text: 'Mmmh... so... sleepy... My Wake-Up Tea... 20 Seashells for the pot... 12 Herbs... 6 Honeycombs... for... sweetness... zzz.', done: '...Oh! Hello. I am awake. Was I asleep? For how long? A HUNDRED PAGES?', reward: { gold: 600, items: [['tea_cup', 3]] } },
      { id: 'shellby_2', type: 'explore', loc: 'coral_lagoon', n: 2, text: 'My old friends the reef fish live in the Coral Lagoon. Visit them twice and tell them Shellby is awake.', done: 'They said \'about time\'. Fish are so impatient.', reward: { gold: 650 } },
      { id: 'shellby_3', type: 'fetch', items: [['coral', 8], ['sea_glass', 15]], text: 'The roofs on my back leak when I swim. 8 Red Coral and 15 Sea Glass for new tiles, please.', done: 'Ahh. Dry huts, happy villagers, happy shell.', reward: { gold: 800, items: [['bubbling_tonic', 2]] } },
    ],
    talk: [
      ['...Oh. ...Hello. ...Give me a moment... to finish... this word.', 'Please do not jump. The huts on my back are very old.'],
      ['Four hundred years... and I still... cannot see my own back.', 'The villagers say I snore like thunder. Thunder snores like ME.'],
      ['Slow is not lazy. Slow is... looking at everything... twice.', 'Saffron used to race me. She won. Every time. It was still fun.'],
      ['You may ride on my back... any time. There is a hammock.', 'For a friend like you... I would almost... hurry.'],
    ],
    camp: ['...Is this a beach? ...It is a very dry beach.', 'Zzz... I am not asleep. I am thinking... with my eyes closed.', 'Lan Ying and I had a napping contest. Nobody has woken up to say who won.'],
  },
  polly: {
    name: 'Polly Prattle', title: 'Gossip Parrot of the Seven Seas', art: A4('polly', 140), color: '#ff5a5a', home: 'driftwood_port', vol: 3, bondCurve: 'v3',
    look: 'A plump, bright parrot in red, yellow and teal feathers with a tiny pirate bandana, a gold monocle and a satchel full of letters, standing on two legs like a little person.',
    personality: 'Chatty, dramatic, nosy and loyal. Repeats what anyone says, in their exact voice. Knows every secret on the sea.',
    story: 'Polly carries letters between the islands and gossip between everybody. She flew through the eternal storm to find help, crashed through a page and landed in the Reader\'s camp. She remembers every word she has ever heard, including what a pale stranger said to Captain Neverdawn.',
    likes: ['gold_dust', 'sea_glass', 'honeycomb'], loved: 'gold_ore', likesChoice: 1, perk: 'gossip',
    quests: [
      { id: 'polly_1', type: 'fetch', items: [['gold_dust', 8], ['sea_glass', 10]], text: 'SQUAWK! Shiny things for Polly\'s nest! 8 Gold Dust and 10 Sea Glass! Polly will tell you a secret. A GOOD one.', done: 'Shiny nest! Secret: Rook practises his captain voice in the mirror. \'ARRR.\' Like that. SQUAWK!', reward: { gold: 500 } },
      { id: 'polly_2', type: 'explore', loc: 'lighthouse', n: 1, text: 'Special delivery for the Last Lighthouse! Too stormy for Polly. Carry it for Polly?', done: '\'Dear Tidewick, you owe me three crackers.\' Polly delivers ALL the important mail.', reward: { gold: 600, items: [['feather_bundle', 1]] } },
      { id: 'polly_3', type: 'fetch', items: [['torn_page', 4], ['parchment', 15]], text: 'Polly collects stories! 4 Torn Pages and 15 Parchment, and Polly will glue them into a book of gossip!', done: 'The Big Book of Squawks! Volume one! Polly is an AUTHOR now!', reward: { gold: 800, items: [['exp_tome', 1]] } },
    ],
    talk: [
      ['SQUAWK! Who are you? Who are YOU? Polly knows. Polly knows everybody.', '\'Get me OUT of this bottle!\' That is what Saffron says. Polly heard it. SQUAWK.'],
      ['Did you hear? Did you HEAR? Marlo sailed on the Golden Gull! Secret! Not a secret anymore!', 'Polly flew through the storm. Polly is very brave. And very wet.'],
      ['\'Endings are just goodbyes with better music.\' That is what the pale man said to Corwin. Polly did not like his voice.', 'You are Polly\'s favourite. Do not tell the others. Polly will tell them.'],   // the clue line
      ['Polly will never repeat YOUR secrets. Mostly. Polly will try very hard.', 'Best friend! BEST FRIEND! Polly is telling EVERYONE!'],
    ],
    camp: ['SQUAWK! Mail call!', '\'Who left the pie out?\' That is what Granny Maple said. Polly is just reporting.', 'Polly taught Kobi to say \'wuff\' in three accents.'],
  },
  tidewick: {
    name: 'Old Tidewick', title: 'Keeper of the Last Lighthouse', art: A4('tidewick', 140), color: '#ffd890', home: 'lighthouse', vol: 3, bondCurve: 'v3',
    look: 'A tall, thin old lighthouse keeper with a long grey beard braided like a rope, a yellow oilskin coat, a hat with a little lamp on top, thick round goggles and a big brass oil lamp in one hand.',
    personality: 'Gentle, poetic, half-blind and stubbornly hopeful. Hums shanties. Talks to the dark like an old friend.',
    story: 'Tidewick has kept the Last Lighthouse for sixty years. Its lamp does not guide ships: it lights the dawn itself, with a flame called the Sunwick. When Neverdawn stole the Sunwick, the sun stopped coming. Tidewick still climbs the two hundred stairs every night to polish a lamp that will not light.',
    likes: ['sand_glass', 'coal', 'sea_glass'], loved: 'sun_stone', likesChoice: 0, perk: 'lamp',
    quests: [
      { id: 'tidewick_1', type: 'fetch', items: [['sand_glass', 30], ['sea_glass', 20], ['magma_core', 2]], beat: 'v3_sunwick', text: 'The Sunwick is back, but the lamp is cracked. 30 Sand Glass and 20 Sea Glass for new lenses, 2 Magma Cores to warm the wick. Then... then we light the dawn.', done: 'Look. LOOK. Sixty years, and I have never seen anything more beautiful than that first spark.', reward: { gold: 800, items: [['elixir_luck', 1]] } },
      { id: 'tidewick_2', type: 'fetch', items: [['coal', 20], ['oak_plank', 10]], text: 'The stairs are rotten and the fire is hungry. 20 Coal and 10 Oak Planks for an old man\'s knees.', done: 'Two hundred stairs and not one creak. Well. One creak. That one is my knee.', reward: { gold: 700 } },
      { id: 'tidewick_3', type: 'win', loc: 'lighthouse', n: 1, text: 'The gulls keep stealing my lamp polish. Win a fight at the lighthouse and teach them manners.', done: 'They left! And one dropped a feather as an apology. I shall keep it.', reward: { gold: 750, items: [['bubbling_tonic', 1]] } },
    ],
    talk: [
      ['Mind the stairs, friend. All two hundred of them.', 'The dark is not evil. It is just waiting. Like me.'],
      ['I polish the lamp every night. Hope is mostly polishing.', 'Saffron waved from the Dawnchaser every morning. I waved back with the light.'],
      ['These goggles see light, not faces. But I know your footsteps now.', 'There is a shanty about the first dawn. I will sing it when we have one.'],
      ['You brought the morning back to an old man. What a thing to see.', 'I hope the first thing you see every day is a sunrise. I will make sure of it.'],
    ],
    camp: ['Your fire is a little lighthouse. I approve.', 'Shall I sing? I am going to sing.', 'The stars look different here. Friendlier.'],
  },
  // ---------------------------------------------------------------- Volume 4 · The Great Library
  vellum: {
    name: 'Madam Vellum', title: 'Head Librarian of Arcadus', art: A4('vellum', 140), color: '#a8b8ff', home: 'reading_room', vol: 4, bondCurve: 'v4',
    look: 'A tall, elderly librarian with silver hair in a neat bun stuck through with two quills, half-moon spectacles on a chain, a long midnight-blue robe hung with ribbon bookmarks, an owl-feather brooch, an armful of books and a big brass library stamp.',
    personality: 'Strict, precise and warm underneath. Dry wit. Hates overdue books and wasted endings. Carries an old guilt.',
    story: 'Vellum has kept the Great Library longer than anyone remembers. She summoned Quillan, her first Reader, and could not bring herself to send him home. When the Gloom began to spread she summoned a new Reader, and then Hush\'s silence froze her mid-sentence.',
    likes: ['parchment', 'magic_ink', 'star_ink'], loved: 'torn_page', likesChoice: 0, perk: 'library',
    quests: [
      { id: 'vellum_1', type: 'fetch', items: [['leather', 30], ['iron_ingot', 10], ['torn_page', 5]], beat: 'v4_vellum', text: 'Your Chronicle of Heroes is a mess of loose pages, dear. To face him it must be properly bound: 30 Leather for the cover, 10 Iron Ingots for the clasps, 5 Torn Pages to fill the gaps.', done: 'There. Every hero, every friend, every page, bound tight. Now nothing he writes can tear you apart.', reward: { gold: 900, items: [['exp_tome', 1]] } },
      { id: 'vellum_2', type: 'fetch', items: [['star_ink', 5], ['torn_page', 10], ['moon_stone', 3]], beat: 'v4_everyone', text: 'One blank page, made to hold an ending: 5 Star Ink, 10 Torn Pages and 3 Moonstones. The hardest page anyone has ever made.', done: 'A blank page. The most frightening thing in any library... and the most hopeful.', reward: { gold: 1000, items: [['elixir_wisdom', 1]] } },
      // post-game favour (after the story's last page)
      { id: 'vellum_3', type: 'fetch', items: [['parchment', 50], ['magic_ink', 10], ['paper_scrap', 40]], text: 'The Reading Room needs new books. So many stories were lost. Let us write new ones.', done: 'Listen. Readers, reading again. This is the sound of a living library.', reward: { gold: 1200, items: [['golden_box', 1]] } },
    ],
    talk: [
      ['That book is overdue, dear. Three hundred years overdue.', 'Shh. No running. Not even from monsters.'],
      ['I summon Readers. It is the hardest job in Arcadus, and the paperwork is terrible.', 'Margaret was a good choice. She looks at everything twice.'],
      ['He used to sit there, by the window. Quillan. He read everything. Even the footnotes.', 'You remind me of him. That frightens me a little. It also gives me hope.'],
      ['When your story ends, dear, I will shelve it myself, at eye level, where everyone can reach.', 'Thank you for finishing what I could not.'],
    ],
    camp: ['Who dog-eared this map? WHO?', 'A camp is just a library with more sausages.', 'I stamped every tent. They are now officially catalogued.'],
  },
  smudge: {
    name: 'Smudge', title: 'The Runaway Inkling', art: A4('smudge', 140), color: '#8a9aff', home: 'forgotten_ward', vol: 4, bondCurve: 'v4',
    look: 'A small round blob of deep indigo-black ink with stubby arms and legs, huge white eyes, a little paper crown too big for him, a bandage on his head and an ink pot bigger than himself.',
    personality: 'Nervous, eager, a bit sneaky. Talks about himself in the third person. Wants a real name and a real ending more than anything.',
    story: 'Inklings are spilled from the Ink Well to carry the Master\'s ink pots. Smudge started reading the books he carried and found out that everyone in them had a name and an ending. Inklings have neither. So he ran away to the Forgotten Ward, where nobody minds a nobody.',
    likes: ['shadow_dust', 'magic_ink', 'paper_scrap'], loved: 'star_ink', likesChoice: 1, perk: 'ink',
    quests: [
      { id: 'smudge_1', type: 'fetch', items: [['shadow_dust', 6], ['magic_ink', 4]], text: 'Smudge wants his OWN ink pot. So Smudge never carries the Master\'s ink again. Please?', done: 'Smudge\'s own pot! Smudge will carry it everywhere. Even in the bath. Inklings do not bath. Smudge will start.', reward: { gold: 600 } },
      { id: 'smudge_2', type: 'win', loc: 'ink_falls', n: 1, text: 'Smudge\'s cousins slide down the Ink Falls all day. Win a fight there, so they see the Reader is stronger than the Master.', done: 'Three cousins ran away from the Master today! They are hiding in your tents. Do not tell.', reward: { gold: 800 } },
      { id: 'smudge_3', type: 'fetch', items: [['paper_scrap', 30], ['torn_page', 3]], text: 'Smudge wants to write his name. A real one. Smudge needs a LOT of practice paper.', done: 'S-M-U-D-G-E. Smudge picked Smudge. Smudge likes it. Smudge KEEPS it.', reward: { gold: 900, items: [['lucky_coin', 1]] } },
    ],
    talk: [
      ['Smudge is not here. Smudge is a shadow. A shadow with eyes.', 'Smudge did not freeze anybody! Smudge only carried the pots!'],
      ['The Master never says thank you. You said thank you. Smudge wrote it down.', 'Snik says Smudge is \'a good little thief\'. Smudge is not a thief. Smudge is a borrower.'],
      ['Smudge read a whole book today! It had an ending! Smudge cried ink.', 'Do inklings get endings? Smudge hopes so. A happy one. With snacks.'],
      ['Smudge has a name and a friend. That is a whole story!', 'If the Master comes for you, Smudge will bite his ankle. Smudge has very small teeth.'],
    ],
    camp: ['Smudge is helping! Smudge spilled the soup. Smudge is helping less now.', 'Snik and Smudge are counting buttons. Forty-two. Always forty-two.', 'Smudge likes campfires. They make Smudge shiny.'],
  },
  dot: {
    name: 'Dot', title: 'The Forgotten Sketch', art: A4('dot', 140), color: '#ffd23f', home: 'forgotten_ward', vol: 4, bondCurve: 'v4',
    look: 'A small girl drawn in soft grey pencil lines like an unfinished sketch: a messy short bob, a big oversized grey sweater with sketchy cuffs, faint pencil guide lines around her, a stubby pencil as long as her arm, and one bright yellow hair clip, the only colour on her.',
    personality: 'Quiet, hopeful and sweet, with a dry little sense of humour. Notices what nobody else does.',
    story: 'Dot was the main character of a story somebody started long ago and never finished; she was cut from the draft before she even had a full name. In the Forgotten Ward she draws all day, hoping someone will notice her. Quillan noticed her. He visits often. He says he is afraid of becoming one of them.',
    likes: ['paper_scrap', 'magic_ink', 'sakura_petal'], loved: 'ruby_shard', likesChoice: 1, perk: 'sketch',
    quests: [
      { id: 'dot_1', type: 'fetch', items: [['ruby_shard', 2], ['sapphire_shard', 2], ['emerald_shard', 2], ['magic_ink', 4]], beat: 'v4_ward', text: 'Can you bring me colours? Real ones. Two Ruby, two Sapphire, two Emerald, and four Magic Ink to mix them in. I want to know what I look like in colour.', done: 'Is that... me? I have BLUE eyes! I never knew I had blue eyes!', reward: { gold: 800, items: [['exp_scroll', 2]] } },
      { id: 'dot_2', type: 'explore', loc: 'star_dome', n: 1, text: 'Will you take me to the Star Dome? I have only ever drawn stars.', done: 'They are so much brighter than my drawings. I am going to draw them again. Better.', reward: { gold: 750 } },
      { id: 'dot_3', type: 'fetch', items: [['torn_page', 6], ['parchment', 20]], text: 'Help me write myself a story? A little one is fine. I know how it starts: \'Once there was a girl nobody remembered...\'', done: '\'...and then a Reader remembered her.\' That is the whole story. It is my favourite.', reward: { gold: 1000, items: [['elixir_luck', 1]] } },
    ],
    talk: [
      ['You can see me? Most people only see a smudge.', 'I drew you a door. It does not open. Sorry. I am still learning doors.'],
      ['Quillan visits us. He brings biscuits. He looks so sad when he leaves.', 'The others here forget things. I forget things too. Not you, though.'],
      ['My outline gets darker when you visit. Look! A tiny bit!', 'I drew everyone in your camp. Kobi is the hardest. He will not stay still.'],
      ['You remembered me. That is the most anyone has ever done.', 'When I grow up, I want to be finished. With you in my story.'],
    ],
    camp: ['I am drawing the campfire. It keeps moving.', 'I drew Rook a paper hat. He is wearing it!', 'Your camp is so colourful. I am getting colour on my sleeves!'],
  },
  hush: {
    name: 'Hush', title: 'Guardian Owl of the Library', art: A4('hush', 140), color: '#dff2ff', home: 'hush_belfry', vol: 4, bondCurve: 'v4',
    look: 'A big, round, snowy-white owl with silver spectacles, a librarian\'s lanyard with a brass key, wing tips shaped like open book pages, big amber eyes, one wing feather held up to her beak in a "shh".',
    personality: 'Soft-spoken, strict about quiet, deeply caring and secretly in love with loud laughter. Ashamed of what the Gloom made her do.',
    story: 'Hush has guarded the Library\'s quiet for a thousand years. Quillan poured ink into her ear while she slept: "If nobody turns a page, nobody ever has to leave." Her shush froze the whole Library. Freed by the Reader, she now hoots at every sunrise, very quietly, to make up for it.',
    likes: ['parchment', 'frost_crystal', 'glow_moss'], loved: 'star_dust', likesChoice: 0, perk: 'hush',
    quests: [
      { id: 'hush_1', type: 'fetch', items: [['frost_crystal', 12], ['star_dust', 2]], text: 'My belfry cracked when the Gloom left me. 12 Frost Crystals and 2 Star Dust to mend it, please. Quietly.', done: 'The bells ring again. Softly. The way they should.', reward: { gold: 700 } },
      { id: 'hush_2', type: 'explore', loc: 'paper_snow', n: 2, text: 'The shelves of the Papersnow Terraces have not breathed in years. Walk among them twice. Let them hear footsteps again.', done: 'I heard them sigh. Books sigh, you know, when someone visits.', reward: { gold: 750, items: [['feather_bundle', 1]] } },
      { id: 'hush_3', type: 'fetch', items: [['parchment', 40], ['paper_scrap', 20]], text: 'I am writing a book of lullabies. For the little ones. And for me.', done: 'The first lullaby is about you. It goes: shh, shh, the Reader is here, the pages are safe.', reward: { gold: 900, items: [['moon_cake', 2]] } },
    ],
    talk: [
      ['Shhh. Welcome. Shhh.', 'I am sorry. For the silence. I am still saying sorry, one page at a time.'],
      ['Alex told me a joke. I laughed so loudly a whole shelf fell over. I have never been happier.', 'Quiet is not empty. Quiet is full of listening.'],
      ['I watched Quillan grow up in this library. He used to read under my wing.', 'Your footsteps are my favourite sound. After laughter.'],
      ['Hoo. Hoo. That is owl for \'I love you\'. Very quietly.', 'Wherever you read, I will keep the quiet for you.'],
    ],
    camp: ['Shhh... no, keep laughing. I like it.', 'I am watching over the tents all night. Owls are very good at nights.', 'Kobi chases my shadow. I let him win.'],
  },
  // ---------------------------------------------------------------- the antagonist (Vol 3-4): cutscene speaker only
  // noBond: never in the Bonds list, no encounter, no favours. Name plate "???" until the beat `aliasUntil` (the story
  // calls him by `alias` before that). The empty lists keep every NPC_ROSTER walker (quests.some, likes...) safe.
  quillan: {
    name: 'Quillan', title: 'The Pale Reader', alias: 'The Pale Stranger', aliasUntil: 'v4_pages', art: A4('quillan', 140), color: '#b08aff', noBond: true, vol: 4,
    look: 'A slim young man with messy ash-grey hair, gentle sad grey eyes, a long grey reader\'s coat with violet ink stains on the cuffs, a long scarf, ink-stained fingers and a tall violet quill pen that drips a little.',
    personality: 'Soft-spoken, clever, lonely, polite even when he is threatening; afraid, not cruel.',
    home: null, likes: [], likesChoice: null, perk: null, quests: [], talk: [[], [], [], []], camp: [],
  },
};
Object.assign(NPC_ROSTER, ROSTER_V9);
for (const id in NPC_ROSTER) NPC_ROSTER[id].id = id;
/** The townsfolk (one per expedition encounter, data/expeditions.js NPCS). */
export const TOWN_ORDER = ['pup', 'elder', 'rivals', 'hermit', 'fortune', 'goblin', 'spirit', 'dwarf', 'merchant', 'fisher'];
/** V9: the 12 NPCs of Explore Volumes 2-4, page by page (Bonds list order once V9_BONDS is on). */
export const TOWN_ORDER_V9 = ['wen', 'lanying', 'bao', 'momo', 'saffron', 'shellby', 'polly', 'tidewick', 'vellum', 'smudge', 'dot', 'hush'];
// V8: the 18 Explore heroes join the cast as recruitable hero NPCs (data/explore_heroes.js: Hero Tales, gates, unlocks).
Object.assign(NPC_ROSTER, HERO_NPCS);
/** V9 switch: the V9 NPCs join the Bonds list (NPC_ORDER: bonds repair, Bonds page, camp perks) once fetch favours /
 *  BOND_CURVE are wired in game/explore_bonds.js (L3) and the Bonds UI (U3). Off = the game runs exactly as before V9. */
export const V9_BONDS = true;
const bondable = (id) => !NPC_ROSTER[id].noBond;
/** Bonds list order: townsfolk, then the hero NPCs (filter with isHeroNpc), then (V9_BONDS) the V9 NPCs; never noBond. */
export const NPC_ORDER = [...TOWN_ORDER, ...HERO_NPC_ORDER, ...(V9_BONDS ? TOWN_ORDER_V9 : [])].filter(bondable);
/** Every NPC with a bond, the V9 NPCs included even while V9_BONDS is off (quest lookups, data checks). */
export const NPC_ORDER_ALL = [...TOWN_ORDER, ...HERO_NPC_ORDER, ...TOWN_ORDER_V9].filter(bondable);
/** A hero NPC (recruiting it unlocks a playable hero). */
export function isHeroNpc(id) { return !!(NPC_ROSTER[id] && NPC_ROSTER[id].hero); }
/** Quest id -> {npc, index, quest} (V9 favours included). */
export const QUEST_BY_ID = {};
for (const id of NPC_ORDER_ALL) NPC_ROSTER[id].quests.forEach((q, i) => { QUEST_BY_ID[q.id] = { npc: id, index: i, quest: q }; });
/** Camp idle spots for NPCs living in the camp (inside the walk ellipse, clear of every station). */
export const CAMP_SPOTS = [
  { x: 560, y: 710 }, { x: 1420, y: 650 }, { x: 620, y: 820 }, { x: 1180, y: 870 }, { x: 1560, y: 730 },
  { x: 1300, y: 720 }, { x: 460, y: 630 }, { x: 1110, y: 450 }, { x: 1440, y: 860 }, { x: 660, y: 500 },
];
