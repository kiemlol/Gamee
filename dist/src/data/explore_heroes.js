// V8 — the 18 Explore HEROES as recruitable NPCs (docs/ARCH.md §21 "V8 hero NPCs + Hero Tales"). Pure data, Node-safe.
// Each hero NPC lives on the Explore map like the townsfolk of data/explore_npcs.js (same record shape: Bonds, three
// favours, talk tiers, liked gifts), plus:
//   hero: '<HEROES id>'   inviting them at 100 % UNLOCKS that hero (profile.unlockedHeroes) — they join the party
//   arc: '<ARCS id>'      their Hero Tale (a side story in the Story tab); the invite also needs the tale finished
//   gate                  optional: Bonds stay frozen until these tale battles are won (Rook: the ambush, Morgash: 3 duels)
//   gateTalk              what they say while the gate is closed; joinLine = the line on the "joined your party!" card
//   art: { hero, fallback }   the hero's frames heroes/<id>_0..3 (copied by the hero agents); fallback = the source skin
// Names / titles are FINAL (docs/V8_HEROES_BRIEF.md roster) and are read from here, so these NPCs work even while the
// HEROES records are still empty. Thai: src/i18n/th_v8_story.js (all speech, backstories, favours, tale lines).
//
// Hero Tales (ARCS): one side story per hero, played in the Story tab (Hero Tales view) with the same cutscene player as
// the main story. A tale starts once the main story reaches `after` (a BEATS id), then walks its steps like main beats:
// step = {id, title, marker, meets, objective, goal, lines}; objective {explore} | {battle: {loc, foe, rec, room}} |
// {quest} | null (the end). Tale battles reuse the manual story battle flow (red "!", Fight card, real room). Speakers:
// 'narrator' | 'wren' | 'lead' | 'pet' (the adventurer's pet, Sylas' tale) | 'npc:<id>' (any NPC, townsfolk included).
// Placeholders {lead} {name} {pet}.

/** Art sources (brief roster): used when assets/img/heroes/<id>_0..3 is missing at runtime. */
export const HERO_ART_FALLBACK = {
  rook: 'heroes/skins/bram_pirate', sylas: 'heroes/skins/bram_elfguard', hrolf: 'heroes/skins/brakka_viking', morgash: 'heroes/skins/brakka_shadow',
  nive: 'heroes/skins/mira_snowscholar', nyx: 'heroes/skins/sera_nightwitch', coralie: 'heroes/skins/sera_seawitch', celeste: 'heroes/skins/mira_courtmage',
  briar: 'heroes/skins/sera_forestdruid', durgan: 'heroes/skins/thorgar_mountainking', rurik: 'heroes/skins/thorgar_runesmith', hawke: 'heroes/skins/thorgar_deadeye',
  jinx: 'heroes/skins/rei_jester', vesper: 'heroes/skins/rei_hunter', kit: 'heroes/skins/rei_goldthief', hana: 'heroes/skins/rei_sakura_tea',
  mei: 'heroes/skins/rei_sk2_jade', zahra: 'heroes/skins/rei_sk2_sun',
};
/** Roster table of the brief (name / title / class), the fallback when HEROES[id] is not filled in yet. */
export const HERO_TABLE = {
  rook: ['Rook', 'Pirate Swashbuckler', 'swordman'], sylas: ['Sylas', 'Elven Guardian', 'swordman'], hrolf: ['Hrolf', 'Orc Viking', 'swordman'],
  morgash: ['Morgash', 'Shadow Orc', 'swordman'], nive: ['Nova', 'Snow Scholar', 'mage'], nyx: ['Emma', 'Night Witch', 'mage'],
  coralie: ['Mary', 'Sea Witch', 'mage'], celeste: ['Alice', 'Court Mage', 'acolyte'], briar: ['Isabel', 'Forest Druid', 'mage'],
  durgan: ['Durgan', 'Mountain King', 'gunner'], rurik: ['Rurik', 'Runesmith', 'gunner'], hawke: ['Harok', 'Deadeye Veteran', 'gunner'],
  jinx: ['Alex', 'Jester', 'thief'], vesper: ['Vesper', 'Vampire Hunter', 'thief'], kit: ['Kitty', 'Gold Thief', 'thief'],
  hana: ['Hana', 'Tea House Girl', 'thief'], mei: ['Mei', 'Jade Swallow', 'swordman'], zahra: ['Zahra', 'Desert Dancer', 'thief'],
};
/** Bonds list order of the hero NPCs (roughly the order their tales open). */
export const HERO_NPC_ORDER = ['rook', 'hawke', 'jinx', 'sylas', 'briar', 'kit', 'hana', 'zahra', 'celeste', 'nyx', 'coralie', 'vesper', 'mei', 'rurik', 'nive', 'morgash', 'hrolf', 'durgan'];

const ART = (id) => ({ hero: id, fallback: HERO_ART_FALLBACK[id] });
const Q = (id, type, a, b, text, done, gold, items) => {
  const q = { id, type, text, done, reward: { gold } };
  if (type === 'bring') { q.item = a; q.n = b; } else q.loc = a;
  if (items) q.reward.items = items;
  return q;
};

/** Hero NPC records (same shape as data/explore_npcs.js NPC_ROSTER entries; merged into it). */
export const HERO_NPCS = {
  rook: {
    color: '#ff8a5a', home: 'harbor', likes: ['pearl', 'gold_dust', 'silk_thread'], likesChoice: 2,
    gate: { arc: 'rook', won: ['rook_2'], text: 'Rook only befriends someone who beat him. Win the ambush in his Hero Tale first!' },
    look: 'A dashing pirate with a feathered captain\'s hat, a red coat, a curved cutlass and a grin full of trouble.',
    personality: 'Loud, dramatic and proud. Respects only people who can beat him in a fair fight.',
    story: 'Rook calls himself the Sea Fox of the Seven Puddles, because so far he has only sailed the lakes and bays of the Wilds. His leaky ship, the Salty Biscuit, needs more repairs than he can pay for.',
    quests: [
      Q('rook_1', 'bring', 'wood', 6, 'The Salty Biscuit leaks like a teapot. 6 Wood would plug the worst holes, matey!', 'She floats! She sails! She only sinks a LITTLE!', 150),
      Q('rook_2', 'bring', 'silk_thread', 3, 'A captain needs a proper hat. 3 Silk Thread for a new one, with a feather this big!', 'Magnificent! The puddles will tremble at my hat!', 200, [['elixir_swift', 1]]),
      Q('rook_3', 'win', 'harbor', 0, 'Bandits and crabs keep bothering the harbour. Win a fight there so the fishermen can sleep.', 'The harbour is safe. Do not tell anyone the Sea Fox has a soft heart.', 300, [['lucky_coin', 1]]),
    ],
    gateTalk: ['Back off, landlubber! Beat my crew first, then we talk.', 'You want to be friends? Ha! Cross cutlasses with me first!'],
    talk: [
      ['Arr! Do not touch the hat.', 'A pirate\'s life is mostly fixing leaks.'],
      ['Want to hear the song of the Sea Fox? It has forty verses.', 'My crew? Fishermen\'s kids. They work for biscuits.'],
      ['Real treasure is a crew that does not run when the cannons go boom.', 'I once fought a giant crab. It won. We are friends now.'],
      ['You are the best first mate a captain could ask for. Wait, are you the captain? Hmm.', 'Wherever you sail, the Sea Fox sails too!'],
    ],
    camp: ['Avast! This camp needs more flags.', 'Who wants a cutlass lesson? Lesson one: the pointy end goes AWAY from you.', 'The campfire smells like adventure. And sausages.'],
    joinLine: 'The Sea Fox joins your crew! Cutlass ready, hat secured!',
  },
  hawke: {
    color: '#c8b07a', home: 'quarry', likes: ['sand_glass', 'iron_ore', 'leather'], likesChoice: 0,
    look: 'A grizzled veteran sharpshooter with a grey moustache, a long ranger coat with medals, a wide hat and a long scoped rifle.',
    personality: 'Gruff, dry-humoured and fiercely protective. Tells war stories. Pretends he does not like children.',
    story: 'Harok served forty years in the Royal Rangers and never missed a shot, which he will tell you about. He retired to Pebblerock Quarry when his eyesight faded, and has been fighting suspicious-looking boulders ever since.',
    quests: [
      Q('hawke_1', 'bring', 'sand_glass', 3, 'Three pieces of Sand Glass. I will grind them into proper spectacles. Military grade.', 'I can see! Is that... a bird? I have not seen a bird in a year! Hello, bird!', 120, [['exp_scroll_small', 1]]),
      Q('hawke_2', 'bring', 'iron_ore', 5, 'Five Iron Ore for a new scope mount. My old one is held together with string and hope.', 'Steady as a mountain. Now I can hit a fly\'s hat from a mile away.', 200),
      Q('hawke_3', 'win', 'quarry', 0, 'Something keeps raiding the quarry carts. Win a fight there and I will cover you from the ridge.', 'Raiders gone, carts safe, and I did not even need my reading glasses.', 300, [['lucky_coin', 1]]),
    ],
    talk: [
      ['Stand up straight, recruit.', 'In my day we walked uphill to the shooting range. Both ways.'],
      ['Forty years of service. Three medals. One very sore knee.', 'Never trust a rock that looks at you funny.'],
      ['You have a good eye, recruit. Almost as good as mine. Almost.', 'I taught Snik to shoot a slingshot. He hit me. I was proud.'],
      ['I would take a bullet for this camp. Well, I would SHOOT a bullet for it. Better plan.', 'Proudest moment of my career? Meeting you lot. Do not tell the Rangers.'],
    ],
    camp: ['Perimeter secure. Squirrels accounted for.', 'Back in the Rangers we had a rule: no singing. I miss singing.', 'These spectacles are the best thing that ever happened to me.'],
    joinLine: 'Deadeye Harok reporting for duty. I never miss!',
  },
  jinx: {
    color: '#ff5a6a', home: 'meadow', likes: ['cloth', 'honeycomb', 'gold_dust'], likesChoice: 2,
    look: 'A grinning jester girl in a red-and-gold harlequin outfit with a belled hat, a painted star under one eye and a belt of daggers.',
    personality: 'Playful, fearless and never serious, except when it really matters. Pranks first, questions later.',
    story: 'Alex ran away from a royal court where nobody was allowed to laugh. She juggled her way across the Wilds with a travelling fair and stayed in Dowbrook, where the pie bandits gave her a mystery to solve and a whole village to prank.',
    quests: [
      Q('jinx_1', 'bring', 'cloth', 3, 'Three Cloth for my secret disguise! It is a pie costume. A giant, delicious-looking pie costume.', 'Look at me! I am a pie! The pie-est pie that ever pied!', 110, [['cake_slice', 2]]),
      Q('jinx_2', 'bring', 'honeycomb', 3, 'Three Honeycomb for my sticky trap. For the bandits. Not for Granny. Probably.', 'The trap is set! Do not step there. Or there. Or anywhere, really.', 190),
      Q('jinx_3', 'explore', 'harbor', 0, 'My juggling act needs a new audience. Take a party to Saltwind Harbor and tell everyone: Alex is coming!', 'The fishermen want a show! I will juggle fish. Live ones. Wish me luck!', 290, [['elixir_swift', 1]]),
    ],
    talk: [
      ['Pick a card! Any card! ...Not that one.', 'Knock knock! Who is there? Alex! Alex who? Alex, behind you!'],
      ['I juggled seven daggers once. Six came back.', 'Laughter is the best medicine. Except for medicine.'],
      ['You laugh at my jokes. Even the bad ones. ESPECIALLY the bad ones.', 'Being silly when things are hard? That is the real magic trick.'],
      ['You are my favourite audience in the whole world. Standing ovation!', 'If you ever feel sad, find me. I have a pie with your name on it. Literally.'],
    ],
    camp: ['Ta-da! I made the campfire purple! ...No? Okay, it is still orange.', 'Who put a squeaky cushion on the log? Not me. Definitely me.', 'Juggling lesson in five minutes! Bring your own knives!'],
    joinLine: 'Ta-daaa! The Jester joins the show! Laughter guaranteed!',
  },
  sylas: {
    color: '#9be07a', home: 'glimmerwood', likes: ['glow_moss', 'oak_plank', 'emerald_shard'], likesChoice: 0,
    look: 'A tall elf guardian in green-and-gold armour with long silver hair, a leaf-shaped blade and calm golden eyes.',
    personality: 'Calm, serious and polite. Secretly soft for small animals. Very bad at jokes.',
    story: 'Sylas has guarded Glimmerwood for three hundred years. Since the Gloom came, the forest creatures grow wild and the Silkfang spiders grow bold, and he is tired of guarding it alone.',
    quests: [
      Q('sylas_1', 'bring', 'glow_moss', 3, 'Three Glow Moss for a tracking charm. Moss that glows finds things that glow.', 'The charm is ready. It hums toward the east.', 120, [['pet_treat', 1]]),
      Q('sylas_2', 'bring', 'spider_silk', 4, 'Bring me 4 Spider Silk. I must learn what the Silkfang webs fear.', 'Interesting. They fear moonlight more than fire. I will remember.', 220),
      Q('sylas_3', 'bring', 'oak_plank', 4, 'The old guardian tree lost a branch in the storm. 4 Oak Planks would make a splint.', 'The tree thanks you. So do I. Quietly.', 320, [['exp_tome', 1]]),
    ],
    talk: [
      ['Walk softly. The trees are listening.', 'I do not do small talk. I do... very small talk.'],
      ['Your pet still bites my boot when I visit. I have decided to take it as a compliment.', 'The mushrooms glow brighter when someone kind is near.'],
      ['Three hundred years, and I have never laughed this much. Twice. I laughed twice.', 'I told a joke to the owl yesterday. It did not laugh. Was it bad?'],
      ['You are welcome in my forest, always. That is the highest honour I can give.', 'Friend. That is a good word. I will use it more.'],
    ],
    camp: ['Your camp is loud. I am getting used to it.', 'I planted a tiny tree by the fire. Please do not sit on it.', 'Every pet in this camp follows me around. I do not know why.'],
    joinLine: 'My blade guards your camp now, friend.',
  },
  briar: {
    color: '#7fe07f', home: 'thicket', likes: ['honeycomb', 'herb', 'mushroom_cap'], likesChoice: 1,
    look: 'A cheerful druid girl in a leafy green cloak and a crown of twigs and flowers, carrying a gnarled staff with a sprouting bud.',
    personality: 'Sunny, gentle and stubborn. Talks to plants, bears and occasionally rocks.',
    story: 'Isabel grew up in Tanglewood with Bramble, a bear cub she found in a thunderstorm. Bramble is not a cub anymore. He is the size of a cottage and still naps in her lap, which is a problem.',
    quests: [
      Q('briar_1', 'bring', 'honeycomb', 3, 'Three Honeycombs! The sweetest smell in the forest might wake my Bramble up.', 'He ate it all and went back to sleep. But he is smiling now!', 120, [['honey_jar', 1]]),
      Q('briar_2', 'bring', 'herb', 5, 'Bramble scratched his paw on a gloom thorn. Five Herbs for a big bear bandage, please.', 'All better! He licked the bandage off, but all better.', 200),
      Q('briar_3', 'explore', 'glimmerwood', 0, 'Bramble\'s grandmother bear lives in Glimmerwood. Could a party take her a basket of berries?', 'Grandma bear says thank you. Also, she ate the basket.', 300, [['pet_treat', 1]]),
    ],
    talk: [
      ['Shh. Bramble is napping. Bramble is always napping.', 'The trees say hello. Well, the small ones do.'],
      ['Bears are just big hugs with claws.', 'I named every flower in this clearing. That one is Steve.'],
      ['Bramble lets you scratch his ears now. That means you are family.', 'When the Gloom is gone, I want to plant a whole forest of flowers.'],
      ['You and Bramble are my two best friends. You are smaller. And you snore less.', 'Wherever you go, we go. Bramble already packed. He packed honey.'],
    ],
    camp: ['Bramble, do not eat the tents.', 'I planted mint by the fire. Now everything smells nice!', 'Has anyone seen a bear? Big? Fluffy? Probably asleep?'],
    joinLine: 'Isabel and Bramble join the party! He is awake! Mostly!',
  },
  kit: {
    color: '#ffd23f', home: 'quarry', likes: ['gold_dust', 'gold_ore', 'sand_glass'], likesChoice: 2,
    look: 'A nimble thief girl with a mischievous grin, a hooded black jacket, a red scarf and gloves stitched with gold thread.',
    personality: 'Quick, cheeky and charming. Cannot resist anything shiny. Has a better heart than she lets anyone see.',
    story: 'Kitty grew up with the Dune Rats, a bandit gang that taught her every trick and none of the kindness. She ran away the day they robbed an orphanage, and has been stealing from bad people ever since. Mostly bad people.',
    quests: [
      Q('kit_1', 'bring', 'gold_dust', 3, 'Three Gold Dust for the Dune Rats\' "goodbye fee". After that I am free. Free and honest-ish.', 'Paid! Free! ...Why do I have a bad feeling about this?', 120, [['gold_pouch', 1]]),
      Q('kit_2', 'explore', 'wreck', 0, 'There is a captain\'s chest on the Golden Gull nobody could open. I can. Take me there? For honest reasons.', 'Opened it! Full of old love letters. I put them back. I am not a monster.', 220, [['key_silver', 1]]),
      Q('kit_3', 'bring', 'copper_ore', 6, 'I am returning all of Snik\'s buttons, but he wants "interest". Six Copper Ore should do it.', 'Snik counted his buttons and cried. Forty-two. Always forty-two.', 320, [['lucky_coin', 1]]),
    ],
    talk: [
      ['Is that your wallet? No? Well, now it is mine. Kidding! Here.', 'Fast hands, faster feet.'],
      ['I can open any lock in five seconds. Four, if I am showing off.', 'Shiny things whisper to me. "Take me, Kitty." I am trying to ignore them.'],
      ['I have not stolen anything in a week. A WEEK. Somebody give me a medal. I will not steal it.', 'You trust me with your stuff. Nobody has ever done that.'],
      ['Best friends share everything. Except my snacks. Okay, even my snacks.', 'I stole something from you, you know. Your friendship. Ha! Gotcha.'],
    ],
    camp: ['Whose coin is this? Mine now. Kidding! Kidding. Mostly.', 'Snik and I are having a button-trading contest. He is winning.', 'This camp has the best snacks to borrow.'],
    joinLine: 'The Gold Thief joins your crew! Your coins are safe. Probably.',
  },
  hana: {
    color: '#ffb0c8', home: 'meadow', likes: ['herb', 'sakura_petal', 'honeycomb'], likesChoice: 0,
    look: 'A sweet tea house girl in a pink floral kimono with a white apron and a big ribbon, carrying a folding fan and a tray of tea cups.',
    personality: 'Polite, warm and secretly very tough. Bows a lot. Can throw a tea tray like a discus.',
    story: 'Hana inherited a tiny travelling tea house from her grandmother, along with one rule: every guest leaves happier than they came. When the Gloom spoiled her tea, she took it very personally. Also, her fan has blades in it.',
    quests: [
      Q('hana_1', 'bring', 'herb', 4, 'Four fresh Herbs, please! I will dry them in the sun and roll them by hand.', 'Smell that! Green and bright. The tea is waking up!', 120, [['tea_cup', 2]]),
      Q('hana_2', 'bring', 'sakura_petal', 3, 'Three Sakura Petals for the moon blossom blend! Gently, please. They bruise easily, like poets.', 'Pink tea! It tastes like a spring morning. Try it! Try it!', 200, [['dumpling', 2]]),
      Q('hana_3', 'bring', 'honeycomb', 3, 'Three Honeycombs for honey cakes. Tea without cake is like a hero without a sword.', 'Fresh honey cakes for the whole camp! Eat them warm!', 300, [['cake_slice', 3]]),
    ],
    talk: [
      ['Welcome! Shoes off, worries off.', 'Would you like tea? I always have tea.'],
      ['Tea is like a hug you can drink.', 'My fan? Oh, it is just a fan. A very sharp fan. For tea emergencies.'],
      ['You always come back. I save you the best cup now.', 'Grandmother said a tea house is not a building. It is the people in it.'],
      ['You are my favourite guest. My only guest who stays for dinner.', 'Wherever you rest, I will have tea ready.'],
    ],
    camp: ['Tea time! Tea time! Everyone sit down!', 'Somebody drank twelve cups. Twelve. He is vibrating.', 'I made cookies shaped like everyone. Yours has a crown.'],
    joinLine: 'The tea house is open at your camp! Hana joins the party!',
  },
  zahra: {
    color: '#ffc84a', home: 'harbor', likes: ['gold_dust', 'sand_glass', 'silk_thread'], likesChoice: 1,
    look: 'A graceful dancer in a golden desert outfit with flowing veils, jingling coin bells and twin curved daggers that flash like sunlight.',
    personality: 'Bright, confident and kind. Turns everything into a dance, including fights and doing the dishes.',
    story: 'Zahra is the star dancer of a desert caravan from the Golden Dunes. Her home oasis is drying up, so she sailed across the sea to find the lost Sun Dance of the Keepers, said to wake any sleeping spring.',
    quests: [
      Q('zahra_1', 'bring', 'gold_dust', 3, 'Three Gold Dust for new dancing bells. A dance without bells is just fancy walking.', 'Listen! Jingle, jingle! Now my feet remember how to fly!', 140),
      Q('zahra_2', 'bring', 'sand_glass', 4, 'Four Sand Glass. I will make a sun mirror, so the caravan can see my dance from the sea.', 'Flash! Flash! The caravan answered! They are dancing on the deck!', 220, [['exp_scroll', 1]]),
      Q('zahra_3', 'explore', 'ruins', 0, 'Take me back to the sun hall one more time. I want to dance there for the Keepers, to say thank you.', 'The hall glowed when I danced. I think the Keepers were watching. And clapping.', 320, [['elixir_luck', 1]]),
    ],
    talk: [
      ['Greetings, sun-friend! Your shadow looks very nice today.', 'Dance with me! No? Later then. Everyone dances later.'],
      ['In the desert we greet the sun every morning. Here, the sun greets me!', 'A dagger dance is just a dance where you must not trip.'],
      ['You dance like a camel. A happy camel! That is a compliment!', 'My caravan writes, asking when I come home. I say: soon. I mean: not yet.'],
      ['You carry the sun inside you, sun-friend. I can see it.', 'Wherever you walk, I will dance beside you.'],
    ],
    camp: ['Clap with me! One, two, spin!', 'The campfire is a small sun. I will dance for it.', 'Who wants to learn the Sun Dance? Step one: smile.'],
    joinLine: 'The sun rises for our party! Zahra dances with you!',
  },
  celeste: {
    color: '#a8c8ff', home: 'glimmerwood', likes: ['herb', 'glow_moss', 'silk_thread'], likesChoice: 0,
    look: 'An elegant mage in a royal blue-and-gold gown with a tall collar, a crescent staff and tiny fireflies circling her hair.',
    personality: 'Proper, kind and a little bossy. Hums when she heals. Cannot stand untidy lines.',
    story: 'Alice served the Queen of Lumenhall for twelve years, keeping the royal lanterns lit with firefly magic. When the Queen\'s lantern broke and the fireflies fled, she followed them across the mountains without even changing her shoes.',
    quests: [
      Q('celeste_1', 'bring', 'herb', 4, 'My fireflies are dim and coughing. Four Herbs, brewed into tea, will heal them right up.', 'Listen... they are humming again. Thank you, darling.', 140, [['bubbling_tonic', 1]]),
      Q('celeste_2', 'bring', 'glow_moss', 4, 'Fireflies need a royal snack. Four Glow Moss, please, served on a nice leaf.', 'Look at them glow! They are positively royal.', 220),
      Q('celeste_3', 'win', 'moonwell', 0, 'The shadow wisps hide at the Moonwell. Win a fight there so they leave my fireflies alone for good.', 'Splendid! The Royal Firefly Guard salutes you. All three thousand of them.', 320, [['elixir_luck', 1]]),
    ],
    talk: [
      ['Posture, darling. Even heroes should stand up straight.', 'Do not shoo the fireflies. They are on duty.'],
      ['A good healer listens first and heals second.', 'I once healed a dragon\'s sneeze. Never again.'],
      ['Court life was all bowing. Camp life is all hugging. I prefer hugging.', 'My fireflies voted. You are their favourite. It was unanimous.'],
      ['If you are ever hurt, call my name. The fireflies will find you first.', 'I left a palace for a campfire. Best choice I ever made.'],
    ],
    camp: ['Line up, fireflies! ...Oh, never mind, they are napping.', 'Bandages, potions, tea. The camp infirmary is open!', 'This fire needs a proper firefly lantern. I shall make one.'],
    joinLine: 'The Court Mage of the camp, at your service. Fireflies, salute!',
  },
  nyx: {
    color: '#c08aff', home: 'moonwell', likes: ['moon_stone', 'shadow_dust', 'mushroom_cap'], likesChoice: 2,
    look: 'A young witch in a midnight-purple dress and a wide pointed hat, with silver moon earrings and little spirit lights floating around her.',
    personality: 'Sharp-tongued, dramatic and proud, but lonely and kind under the attitude.',
    story: 'Emma learned night magic from the moon itself. When the Gloom came, she started fighting it in secret every night, but because her magic is purple too, the villagers decided she was the villain.',
    quests: [
      Q('nyx_1', 'bring', 'shadow_dust', 3, 'Bring me 3 Shadow Dust. I will brew it into something the Gloom really hates: glitter.', 'Purple glitter bombs. The Gloom will never feel pretty again.', 160),
      Q('nyx_2', 'bring', 'mushroom_cap', 5, 'My spirits are hungry, and they only eat Mushroom Caps. 5 of them. Do not ask why.', 'Look at them glow! Well-fed spirits are happy spirits.', 230, [['exp_scroll', 1]]),
      Q('nyx_3', 'bring', 'moon_stone', 1, 'One Moonstone, and I can make a moon charm that keeps the Gloom away from your camp.', 'Hang it by the fire. If anything gloomy comes close, it will sneeze glitter.', 340, [['elixir_luck', 1]]),
    ],
    talk: [
      ['What? Never seen a witch before?', 'Purple is a colour, not a crime.'],
      ['My spirits like you. That is rare. They usually bite.', 'The moon tells me secrets. Mostly gossip about the stars.'],
      ['I almost forgot what friends feel like. Warm. Annoying. Good.', 'Granny Maple sends me pie every week now. I am doomed to be happy.'],
      ['If anyone calls you a villain, send them to me. I will turn them into a toad. A nice toad.', 'Midnight is better with you around.'],
    ],
    camp: ['The night is young, and so am I. Mostly.', 'My spirits are playing tag with the fireflies.', 'Who stole my hat? ...Oh. I am wearing it.'],
    joinLine: 'The Night Witch joins your coven! Er, camp!',
  },
  coralie: {
    color: '#5ad8c8', home: 'wreck', likes: ['coral', 'pearl', 'seashell'], likesChoice: 1,
    look: 'A sea witch with long sea-green hair, a coral crown, a flowing dress like ocean waves and a staff topped with a glowing pearl.',
    personality: 'Graceful, playful and a bit theatrical. Talks to fish. Calls everyone darling.',
    story: 'Mary grew up in a coral garden under Saltwind Bay, singing with the whales. When the Gloom turned her tide purple, she came ashore to fight it, and found out that people on land are very scared of sea witches.',
    quests: [
      Q('coralie_1', 'bring', 'seashell', 6, 'Six Seashells, darling, for new chimes. The fish will not come home without their evening song.', 'Listen... the chimes are singing. The fish are dancing. Bliss.', 140),
      Q('coralie_2', 'bring', 'coral', 4, 'The Gloom bleached my coral garden. Four pieces of Red Coral will help it grow back.', 'Pink and red again! The little seahorses are SO pleased.', 220, [['pearl', 1]]),
      Q('coralie_3', 'explore', 'harbor', 0, 'Take a party to Saltwind Harbor and tell the fishermen the sea witch says hello. Nicely.', 'They waved back! One of them fainted, but he waved first.', 320, [['bubbling_tonic', 2]]),
    ],
    talk: [
      ['Mind the puddles, darling. Some of them are my friends.', 'Do not be afraid. My curses are mostly about bad haircuts.'],
      ['The whales sing about you now. It is a short song. It is growing.', 'Land is so dry. How do you all live like this?'],
      ['Marlo brings me fish every morning. We just talk. Fish have opinions.', 'One day I will show you my coral garden. Take a very big breath.'],
      ['You are my favourite person on land. And in the sea, honestly.', 'If you ever sail, darling, the tide will carry you home. I asked it to.'],
    ],
    camp: ['This fire is far too dry. I adore it anyway.', 'Who wants a water bubble to sit in? Very refreshing.', 'The rain loves this camp. So do I.'],
    joinLine: 'The tide turns in your favour, darling! Mary joins the party!',
  },
  vesper: {
    color: '#d05a6a', home: 'ruins', likes: ['silver_ore', 'bone', 'shadow_dust'], likesChoice: 0,
    look: 'A sharp-eyed hunter in a long dark coat and wide hat, with silver stakes on her belt and a pair of small crossbows.',
    personality: 'Cool, suspicious and dryly funny. Trusts nobody at first, then trusts you with her life.',
    story: 'Vesper comes from a family of monster hunters and has chased the legendary Count for six years. She has never lost a hunt, never smiled in public and never admitted that she is afraid of moths.',
    quests: [
      Q('vesper_1', 'bring', 'silver_ore', 3, 'Three Silver Ore. I will forge silver stake tips. The Count hates silver. Everyone says so.', 'Sharp, shiny, deadly. Exactly like me. ...That was a joke. Laugh.', 160),
      Q('vesper_2', 'win', 'lair', 0, 'The Count\'s last guards fled to Gloomfang Lair. Win a fight there. Leave nothing that bites.', 'Clean work. You would make a decent hunter. Decent. Do not let it go to your head.', 260, [['elixir_swift', 1]]),
      Q('vesper_3', 'bring', 'bone', 6, 'Six Bones. The Count wants a bigger pillow fort. Do not ask. He is very old and very small.', 'He squeaked at me. I think that means thank you. I am not crying, it is dusty.', 340, [['silver_box', 1]]),
    ],
    talk: [
      ['Show me your teeth. ...Fine.', 'The night has eyes. Most of them belong to bats.'],
      ['I have a stake for every monster and a tea for every friend. I have one tea.', 'Garlic is overrated. Silver is forever.'],
      ['I visit the Count on Tuesdays. We do not talk. We just sit. It is nice.', 'You make the night feel shorter.'],
      ['Hunters work alone. I used to think so. I was wrong.', 'If anything ever hunts you, it will have to get past me first.'],
    ],
    camp: ['Perimeter checked. No vampires. Two suspicious moths.', 'Who left garlic bread out? ...I am taking it. For safety.', 'The fire keeps the dark away. I like that more than I say.'],
    joinLine: 'The hunt continues, with you. Vesper joins the party.',
  },
  mei: {
    color: '#5ad890', home: 'moonwell', likes: ['emerald_shard', 'sakura_petal', 'silk_thread'], likesChoice: 1,
    look: 'A swift girl in a green-and-white outfit with jade-tipped darts, wing-like sleeves and a jade swallow hairpin.',
    personality: 'Fast, bubbly and impatient. Talks quickly, walks quickly, eats quickly. Hates waiting more than anything.',
    story: 'Mei is the fastest courier of the Eastern Isles, famous for never being late and never staying anywhere longer than a cup of tea. Her grandmother gave her one last delivery: a jade letter for the bravest hero in the Wilds.',
    quests: [
      Q('mei_1', 'bring', 'emerald_shard', 2, 'Two Emerald Shards! Green gems make the jade seal glow. Quick, quick, quick!', 'It glows when you stand near! Interesting. VERY interesting.', 180),
      Q('mei_2', 'explore', 'glimmerwood', 0, 'Deliver my postcard to Glimmerwood! I would do it myself, but I already went there. Twice. Today.', 'Delivered! The owls said thanks. Then they ate the postcard.', 240, [['feather_bundle', 1]]),
      Q('mei_3', 'bring', 'silk_thread', 3, 'Three Silk Threads to sew a new courier bag. My old one has a hole the size of a swallow.', 'Perfect! Room for letters, snacks and snacks for later!', 320, [['elixir_swift', 1]]),
    ],
    talk: [
      ['Hi! Bye! Wait, hi again!', 'Fastest courier in the East! Ask me anything! Quickly!'],
      ['I once delivered a letter before it was written. Do not ask how.', 'Slow down? What does that mean? Is it a game?'],
      ['I have stayed at your camp three whole days. A new record!', 'Grandma would like you. She likes people who do not rush. Weird, right?'],
      ['I used to fly everywhere. Now I want to fly home. Home is here.', 'Bravest hero in the Wilds? Grandma was right. It is you.'],
    ],
    camp: ['Delivery! ...For nobody. I just like saying it.', 'Race me to the tents! Go! I won!', 'Sitting still is very hard. I am practising.'],
    joinLine: 'Delivery complete! The Jade Swallow joins your party!',
  },
  rurik: {
    color: '#ffa04a', home: 'ruins', likes: ['rune_stone', 'ancient_rune', 'coal'], likesChoice: 1,
    look: 'A sturdy dwarf gunsmith with a braided copper beard, goggles, a rune-covered leather apron and a long rifle carved with glowing runes.',
    personality: 'Proud, precise and easily excited. Talks to his tools. Explodes things by accident, sometimes on purpose.',
    story: 'Rurik comes from a long line of dwarven runesmiths who carve magic into metal. He can make a bullet that freezes, burns or whistles a song, but the ancient Sun Rune of the Keepers has beaten him for ten years.',
    quests: [
      Q('rurik_1', 'bring', 'rune_stone', 3, 'Three blank Rune Stones, please. I will carve them very carefully. Two of them will probably explode.', 'Only one exploded! A new record! Rurik is improving!', 160),
      Q('rurik_2', 'bring', 'ancient_rune', 2, 'Two Ancient Runes from the old temple. I must study how the Keepers held their chisels.', 'Aha! They carved from the BOTTOM up. Ten years, and it was that simple.', 260, [['exp_scroll', 1]]),
      Q('rurik_3', 'win', 'ruins', 0, 'Rurik made a frost-and-fire bullet. Win a fight at the Old Sun Ruins so I can see it work. From a safe distance.', 'Steam! So much steam! The skeletons looked very confused. Perfect.', 360, [['elixir_might', 1]]),
    ],
    talk: [
      ['Do not touch that. Or that. Especially not THAT.', 'A rune is a promise carved in stone. A loud promise.'],
      ['Rurik once carved a rune that made bread rise. Very slowly. Over a year.', 'My rifle has a name. It is a secret. It is Gertrude.'],
      ['You hold a ladder very well. That is a high compliment from a dwarf.', 'I carved your name in a rune. It means "friend who survives explosions".'],
      ['Every rune I carve now has a little sun in it. For the camp.', 'Rurik has never had so many friends. Rurik will carve you all a rune. A safe one.'],
    ],
    camp: ['Who wants a rune? This one makes your socks warm. Mostly.', 'Do not stand there. I am testing a rune. ...Okay, you can stand there now.', 'Old Hob says my runes are getting better. He also said "duck".'],
    joinLine: 'Runes carved, rifle loaded. Rurik marches with you!',
  },
  nive: {
    color: '#bfe8ff', home: 'frostvein', likes: ['frost_crystal', 'moon_stone', 'parchment'], likesChoice: 1,
    look: 'A small scholar girl in a fluffy white coat, earmuffs and round glasses, with a satchel full of notebooks and snowflake charts.',
    personality: 'Curious, cheerful and very talkative. Takes notes about everything, including you.',
    story: 'Nova travels the snowy north studying snow, ice and anything that sparkles. When a glowing snowball fell from the sky, she crossed three mountains to find it, armed with a notebook and a very strong snowball arm.',
    quests: [
      Q('nive_1', 'bring', 'frost_crystal', 3, 'My snow-lens needs 3 Frost Crystals to see the glowing trail. Science is cold work!', 'The lens works! Everything is blue and sparkly! I love it!', 160, [['feather_bundle', 1]]),
      Q('nive_2', 'bring', 'parchment', 5, 'I filled my last notebook! 5 Parchment, please, before I start writing on my sleeves.', 'New pages! I already filled two. About you. Mostly good things.', 240, [['exp_scroll', 1]]),
      Q('nive_3', 'explore', 'moonwell', 0, 'Does the Moonwell glow like my little star did? Could a party go and take a look?', 'Same glow! Stars and moonlight are cousins. I KNEW it!', 340, [['star_shard', 3]]),
    ],
    talk: [
      ['Did you know no two snowflakes are the same? I checked eleven thousand.', 'Hello! Can I measure your shadow? For science.'],
      ['I throw snowballs very hard. It is the only sport I am good at.', 'Cold hands, warm notebook. That is my motto.'],
      ['I wrote a whole chapter about your camp. It is called "Very Loud, Very Kind".', 'Sometimes I miss the little star. Then I look up and wave.'],
      ['You are my favourite research subject. Ah, I mean FRIEND. Friend!', 'If you ever get lost in the snow, follow the glow. I will be there.'],
    ],
    camp: ['This camp has 47 different kinds of mud. Fascinating.', 'Snowball fight? I will go easy on you. A little.', 'The stars look closer from here.'],
    joinLine: 'My notebook and my snowballs are ready. Onward, for science!',
  },
  morgash: {
    color: '#7a9aff', home: 'lair', likes: ['monster_fang', 'shadow_dust', 'troll_hide'], likesChoice: 2,
    gate: { arc: 'morgash', won: ['morgash_2', 'morgash_3', 'morgash_4'], text: 'Morgash only respects strength. Win all 3 duels in his Hero Tale before he will even talk to you.' },
    look: 'A huge grey-skinned orc in black shadow armour, with glowing blue eyes and a blade that drinks the light.',
    personality: 'Blunt, proud and honourable. Respects strength, loves duels, secretly loves sandwiches.',
    story: 'Morgash left the Shadow Clan to find a warrior who could beat him. Nobody ever has. He wanders the Wilds challenging anyone with a weapon, and it is getting very lonely at the top.',
    quests: [
      Q('morgash_1', 'win', 'lair', 0, 'Morgash wants to see you fight without him. Win a battle at Gloomfang Lair. Morgash will watch. And judge.', 'Good. Your sword arm is less sad than before.', 220, [['elixir_might', 1]]),
      Q('morgash_2', 'bring', 'monster_fang', 6, 'A Shadow Clan necklace needs 6 Monster Fangs. Morgash lost his in the last duel. YOUR fault.', 'Now Morgash looks scary again. Thank you. Grr.', 260),
      Q('morgash_3', 'bring', 'troll_hide', 3, 'Morgash will make you a clan cloak. Bring 3 Troll Hides. Yes, YOU get a cloak. Do not cry.', 'There. Now you are honorary Shadow Clan. Morgash is... a little proud.', 380, [['silver_box', 1]]),
    ],
    gateTalk: ['Talk? Morgash does not talk to the weak. Morgash talks with his blade.', 'Beat me three times. Then we will be... less enemies.'],
    talk: [
      ['Hmph.', 'Morgash is not your friend. Morgash is your rival.'],
      ['You eat too little. Warriors need big meals.', 'Morgash has 37 scars. Each one is a story. Most are about falling over.'],
      ['Your camp is loud. Morgash likes loud.', 'The Gloom is a coward. It hides in smoke. Morgash will punch it.'],
      ['You beat Morgash. Now nobody else is allowed to beat you. Morgash will see to it.', 'Brother in arms. Sister in arms. Friend in arms. Morgash does not mind which. In arms.'],
    ],
    camp: ['Morgash guards the camp. Nothing gets past Morgash. Except butterflies. Butterflies are allowed.', 'Who wants to arm wrestle? Nobody? Again?', 'This fire is good for roasting. Roasting what? Everything.'],
    joinLine: 'Morgash follows the strongest. Today, that is you!',
  },
  hrolf: {
    color: '#8ad04a', home: 'frostvein', likes: ['coal', 'wolf_pelt', 'iron_ore'], likesChoice: 2,
    look: 'A huge green orc viking with a horned helmet, a braided red beard, a fur cloak and a giant double-bladed axe.',
    personality: 'Loud, jolly and endlessly optimistic. Sings sea songs he made up himself. Hugs too hard.',
    story: 'Hrolf sailed from the far north to find the edge of the world. He found Frostvein Lake instead, and his longship froze in the middle of it. Three winters later he is still waiting for spring, singing to keep warm.',
    quests: [
      Q('hrolf_1', 'bring', 'coal', 6, 'Coal! Six chunks of coal! We build fires all around the ship and melt this stubborn lake!', 'The ice is cracking! Listen to her sing! Or creak. Same thing!', 200),
      Q('hrolf_2', 'bring', 'wolf_pelt', 3, 'The yetis stole all my blankets. Three Wolf Pelts would make a fine new cloak for Hrolf!', 'WARM! Hrolf is warm for the first time in three years! Hrolf could cry!', 260, [['elixir_might', 1]]),
      Q('hrolf_3', 'win', 'frostpeak', 0, 'Hrolf wants a saga about his new friends! Win a battle at Frostpeak Sanctum, and Hrolf will sing about it forever.', 'The Saga of the Camp Heroes, verse one hundred! You are in all of them!', 380, [['silver_box', 1]]),
    ],
    talk: [
      ['HAH! A tiny person! Hello, tiny person!', 'Every day is a good day for a sea song!'],
      ['Hrolf once wrestled a walrus. We are best friends now. He writes letters.', 'The secret of a long voyage? Snacks. Many snacks.'],
      ['You are good crew. You row with your heart!', 'Hrolf made up a song about you. It has many verses. All of them are loud.'],
      ['Brother of the axe! Sister of the shield! Friend of Hrolf!', 'One day we will find the edge of the world together. Hrolf will bring the soup.'],
    ],
    camp: ['SKOL! Who wants a sea song?', 'This camp would make a fine longship. It just needs a sail. And water.', 'Hrolf carved a dragon on the woodpile. You are welcome.'],
    joinLine: 'SKOL! Hrolf joins the crew! To adventure, and to soup!',
  },
  durgan: {
    color: '#ffd890', home: 'mines', likes: ['silver_ore', 'gold_ore', 'sapphire_shard'], likesChoice: 1,
    look: 'A broad dwarf king with a long braided white beard, a golden crown, a fur-trimmed red cloak and a heavy gilded hand cannon.',
    personality: 'Grand, booming and stubborn, with a big heart and bad knees. Loves speeches. Hates stairs.',
    story: 'Durgan has ruled the dwarves of Copperpick for two hundred years. He once banished his best smith, Grumbo, over an argument about a hat, and has regretted it every day since. He will never, ever admit it.',
    quests: [
      Q('durgan_1', 'bring', 'silver_ore', 4, 'Four Silver Ore for silver cannon shot! Golems hate silver. Probably. Let us find out!', 'Shiny shot for a shiny day! The mountain thanks you!', 220),
      Q('durgan_2', 'bring', 'gold_ore', 2, 'A king\'s crown should not be dented. Two Gold Ore to polish out the golem\'s thumbprints.', 'There! I shine like a sunrise. A short, bearded sunrise.', 300, [['key_silver', 1]]),
      Q('durgan_3', 'explore', 'ember', 0, 'Grumbo\'s old forge is in the Emberforge Crater. Send a party and leave him a note: "Sorry about the hat."', 'He wrote back. It says "Bah." That is dwarvish for "I forgive you."', 400, [['miners_pickaxe', 2]]),
    ],
    talk: [
      ['You may address me as Your Majesty. Or Durgan. Or "Hey, beard".', 'In my day, mountains were taller. And so was I.'],
      ['A king\'s job is mostly signing things and eating cake.', 'My cannon is named Bessie. Do not touch Bessie.'],
      ['You remind me of myself when I was young. Shorter beard, though.', 'Grumbo and I play cards on Sundays now. He cheats. I let him.'],
      ['By royal decree: you are a friend of the mountain, forever.', 'A crown is heavy. Friends make it lighter.'],
    ],
    camp: ['Royal decree: more cake at camp!', 'This camp has no throne. I shall sit on a log, like a commoner. It is wonderful.', 'Bessie needs polishing. Anyone?'],
    joinLine: 'The Mountain King marches with you! Bessie is loaded!',
  },
};
for (const id in HERO_NPCS) {
  const N = HERO_NPCS[id], T = HERO_TABLE[id];
  Object.assign(N, { id, name: T[0], title: T[1], heroClass: T[2], hero: id, arc: id, art: ART(id), perk: 'hero', kind: 'hero' });
}

// ====================================================================== HERO TALES
const L = (s, t) => [s, t];
/** Tale battle foes (merged into data/explore_story.js STORY_FOES -> data/expeditions.js FOES: texts + auto-resolve). */
export const ARC_FOES = {
  rook_crew: { name: 'Captain Rook and his pirate crew', pow: 1, loot: [['silk_thread', 2], ['pearl', 1]], gold: 1.4 },
  ghost_crew: { name: 'the ghost crew of the Golden Gull', pow: 1.05, loot: [['ghost_essence', 1], ['pearl', 1], ['silk_thread', 2]], gold: 1.5 },
  morgash_1: { name: 'Morgash of the Shadow Clan', pow: 1.05, loot: [['shadow_dust', 2], ['monster_fang', 2]], gold: 1.3 },
  morgash_2: { name: 'Morgash, back for a rematch', pow: 1.1, loot: [['shadow_dust', 2], ['troll_hide', 1]], gold: 1.5 },
  morgash_3: { name: 'Morgash, unchained', pow: 1.15, loot: [['shadow_dust', 3], ['obsidian_chunk', 2]], gold: 2 },
  silkfang: { name: 'the Silkfang spiders', pow: 1, loot: [['spider_silk', 3], ['venom_sac', 1]] },
  snuggles: { name: 'Big Snuggles the yeti and his family', pow: 1.05, loot: [['frost_crystal', 2], ['wolf_pelt', 2]], gold: 1.4 },
  wisp_swarm: { name: 'a swarm of shadow wisps', pow: 0.95, loot: [['glow_moss', 3], ['moon_stone', 1]] },
  gloom_coven: { name: 'the shamans of the midnight Gloom', pow: 1, loot: [['shadow_dust', 2], ['moon_stone', 1]] },
  boar_stampede: { name: 'a bramble boar stampede', pow: 0.95, loot: [['leather', 3], ['honeycomb', 1]] },
  tide_crabs: { name: 'the crabs of the gloom tide', pow: 1, loot: [['coral', 2], ['pearl', 1]] },
  yeti_raiders: { name: 'the yetis living on Hrolf\'s ship', pow: 1.05, loot: [['wolf_pelt', 2], ['frost_crystal', 2]] },
  throne_golem: { name: 'the crystal golem on Durgan\'s throne', pow: 1.05, loot: [['silver_ore', 2], ['sapphire_shard', 1]], gold: 1.6 },
  rune_guardian: { name: 'a Sunstone Guardian Rurik woke up', pow: 1, loot: [['rune_stone', 2], ['ancient_rune', 1]] },
  quarry_pests: { name: 'the quarry boars and rock critters', pow: 0.9, loot: [['iron_ore', 2], ['leather', 2]] },
  pie_bandits: { name: 'the pie bandits', pow: 0.9, loot: [['cloth', 3], ['honeycomb', 1]], gold: 1.2 },
  count_guard: { name: 'the Count\'s guard', pow: 1, loot: [['bone', 3], ['skull_fragment', 1]] },
  dune_rats: { name: 'the Dune Rats gang', pow: 1, loot: [['gold_dust', 2], ['leather_strap', 2]], gold: 1.5 },
  storm_test: { name: 'the storm of Mei\'s test', pow: 1, loot: [['emerald_shard', 1], ['moon_stone', 1]] },
  dancing_bones: { name: 'the dancing skeletons of the sun hall', pow: 0.95, loot: [['bone', 3], ['gold_dust', 1]] },
};
/** Tale battle reward (on top of the trip loot): Gold Tokens by the place's danger + 1 Star Token. */
export const ARC_BATTLE_REWARD = { gold: 100, perDanger: 50, star: 0 };   // star 0: no Star Tokens from battles (user 2026-10-29: "ห้ามดรอป star token ใครให้เอามาดรอปเอาออกทุกด่าน")
/** Bond points for every tale scene the hero NPC is in, and for finishing their tale. */
export const ARC_BOND = { scene: 5, done: 10 };

const B = (loc, foe, rec, room) => ({ battle: { loc, foe, rec, room } });

/**
 * Hero Tales. after = main story beat (data/explore_story.js id) that opens the tale. steps[0] is the teaser; the last step
 * (objective null) is the epilogue = tale complete.
 */
export const ARCS = [
  {
    id: 'rook', npc: 'rook', title: 'The Sea Fox\'s Ambush', after: 'c1_smoke',
    blurb: 'Black sails over Saltwind Harbor, a "harbour tax" on fish and a pirate who only respects a good fight.',
    steps: [
      { id: 'rook_1', title: 'Black Sails', marker: 'harbor', objective: { explore: 'harbor' }, goal: 'Explore Saltwind Harbor', lines: [
        L('wren', '{lead}, look! A ship with black sails dropped anchor at Saltwind Harbor last night.'),
        L('npc:fisher', 'Pirates! They took my whole catch and called it a "harbour tax". A TAX! On FISH!'),
        L('lead', 'Pirates in the Wilds? Not on our watch.'),
        L('wren', 'Send a party to the harbour. Carefully. Pirates bite... well, not literally. Probably.'),
      ] },
      { id: 'rook_2', title: 'The Sea Fox', marker: 'harbor', meets: ['rook'], goal: 'Win the ambush at Saltwind Harbor',
        objective: B('harbor', 'rook_crew', 140, { type: 'elite', elite: 'rook_captain', pool: { pirate_deckhand: 4, pirate_gunner: 2 }, title: 'Ambush at Saltwind Harbor' }), lines: [
        L('narrator', 'The party walks onto the pier... and a fishing net drops from the rigging. Ambush!'),
        L('npc:rook', 'Ahoy, landlubbers! Welcome to MY harbour. I am Rook, the Sea Fox of the Seven Puddles!'),
        L('lead', 'Seven Puddles? Do you mean the Seven Seas?'),
        L('npc:rook', 'I have only seen these puddles so far. Big ones! Now hand over your snacks, your coins and your nicest hat!'),
        L('lead', 'We do not give in to pirates!'),
        L('npc:rook', 'Then we do this the fun way. Crew! Cutlasses out!'),
      ] },
      { id: 'rook_3', title: 'A Pirate\'s Respect', marker: 'harbor', meets: ['rook'], objective: { quest: 'rook_1' }, goal: 'Help Rook patch his ship (Bonds page)', lines: [
        L('narrator', 'Rook\'s hat flies off and lands in the sea. His whole crew stops fighting to watch it float away.'),
        L('npc:rook', 'My hat... Nobody has EVER knocked off my hat. Ha! HA HA! You fight like a summer storm!'),
        L('npc:rook', 'A pirate only bows to someone stronger. So... I bow. A small bow. Do not tell my crew.'),
        L('lead', 'Then stop robbing the fishermen.'),
        L('npc:rook', 'Deal! Truth is, the "tax" was for patching the Salty Biscuit. She leaks like a teapot. Help me fix her, and we talk like friends.'),
      ] },
      { id: 'rook_4', title: 'Ghosts of the Golden Gull', marker: 'wreck', goal: 'Beat the ghost pirates at Shipwreck Cove',
        objective: B('wreck', 'ghost_crew', 280, { type: 'battle', pool: { mummy: 3, ice_wraith: 3, pirate_deckhand: 1 }, title: 'Ghosts of the Golden Gull' }), lines: [
        L('npc:rook', 'She floats! Now, a confession. My grandfather was cabin boy on the Golden Gull, the old wreck in the cove.'),
        L('npc:rook', 'Its ghost crew still guards his brass compass. Grandpa said it points to "the treasure you need most".'),
        L('lead', 'Ghost pirates? Count us in.'),
        L('npc:rook', 'Ha! Real pirates against ghost pirates. The puddles have never seen such a battle!'),
      ] },
      { id: 'rook_5', title: 'Captain of the Camp', marker: null, objective: null, goal: 'Rook\'s tale is complete!', lines: [
        L('narrator', 'The ghosts fade into the sea mist. In the captain\'s cabin, an old brass compass begins to glow.'),
        L('npc:rook', 'Grandpa\'s compass. It says the treasure I need most is...'),
        L('npc:rook', '...pointing at YOUR camp? Bah! This thing is broken. Or very, VERY clever.'),
        L('npc:rook', 'Fine. A captain follows his compass. Earn my full trust, matey, and the Sea Fox sails with you!'),
      ] },
    ],
  },
  {
    id: 'hawke', npc: 'hawke', title: 'One Last Shot', after: 'c1_smoke',
    blurb: 'Someone is shooting at rocks in the quarry. The rocks, as far as anyone can tell, did nothing wrong.',
    steps: [
      { id: 'hawke_1', title: 'Shots at the Quarry', marker: 'quarry', objective: { explore: 'quarry' }, goal: 'Explore Pebblerock Quarry', lines: [
        L('wren', 'Someone is shooting at the boulders in Pebblerock Quarry. Snik says the boulders "did nothing wrong".'),
        L('npc:goblin', 'Big old man with a big old gun! He shouts "HALT!" at rocks! Snik is scared! Also confused!'),
        L('lead', 'Let us go before he hits something that is not a rock.'),
      ] },
      { id: 'hawke_2', title: 'The Old Deadeye', marker: 'quarry', meets: ['hawke'], objective: { quest: 'hawke_1' }, goal: 'Bring Harok 3 Sand Glass (Bonds page)', lines: [
        L('npc:hawke', 'HALT! Who goes there? Friend or foe? ...Oh. You are a person. I thought you were a very short rock.'),
        L('npc:hawke', 'Harok. Deadeye Harok. Forty years in the Royal Rangers, never missed a shot. Not once.'),
        L('npc:hawke', 'Well. Not until my spectacles broke last spring. Now everything is a blur. Including you. Hello, blur.'),
        L('npc:hawke', 'Bring me Sand Glass, and I can grind new lenses. Then we shall see who misses.'),
      ] },
      { id: 'hawke_3', title: 'Target Practice', marker: 'quarry', goal: 'Help Harok test his new spectacles at the quarry',
        objective: B('quarry', 'quarry_pests', 120, { type: 'battle', pool: { bramble_boar: 4, crystal_golemite: 3 }, title: 'Target Practice' }), lines: [
        L('narrator', 'Harok puts on his new spectacles and blinks.'),
        L('npc:hawke', 'Good heavens. Trees have LEAVES? Each one? Separately?'),
        L('npc:hawke', 'And those are not boulders rolling toward us. Those are boars. Angry ones. Time for some target practice!'),
      ] },
      { id: 'hawke_4', title: 'Never Missed', marker: null, objective: null, goal: 'Harok\'s tale is complete!', lines: [
        L('narrator', 'Bang. Bang. Bang. Every shot hits. Harok lowers his rifle with a slow, proud smile.'),
        L('npc:hawke', 'Still got it. Forty years, and still got it.'),
        L('npc:hawke', 'I retired because I could not see. Now I can see just fine. And what I see is a camp that needs a sharpshooter.'),
        L('npc:hawke', 'I will watch your backs, young ones. From very, very far away.'),
      ] },
    ],
  },
  {
    id: 'jinx', npc: 'jinx', title: 'The Prank War', after: 'c1_smoke',
    blurb: 'Blue chickens, salty pies and ribbons on every cow. Dowbrook has a prankster problem.',
    steps: [
      { id: 'jinx_1', title: 'Pranks in Dowbrook', marker: 'meadow', objective: { explore: 'meadow' }, goal: 'Explore Dowbrook Village', lines: [
        L('npc:elder', 'Somebody painted my chickens BLUE. And swapped the sugar for salt. And tied ribbons on all the cows!'),
        L('npc:elder', 'It is that jester girl from the travelling fair. Go and catch her before she pranks my pies!'),
      ] },
      { id: 'jinx_2', title: 'The Jester', marker: 'meadow', meets: ['jinx'], objective: { quest: 'jinx_1' }, goal: 'Bring Alex 3 Cloth (Bonds page)', lines: [
        L('npc:jinx', 'Ta-daaa! You found me! Well, you found my decoy. I am behind you. No, the OTHER behind you!'),
        L('npc:jinx', 'Alex the Jester, at your service! The pranks? A distraction. I am secretly hunting the pie bandits!'),
        L('lead', '...With blue chickens?'),
        L('npc:jinx', 'Blue chickens are VERY distracting. Help me finish my disguise and I will show you the plan. I need Cloth!'),
      ] },
      { id: 'jinx_3', title: 'The Great Pie Heist', marker: 'meadow', goal: 'Catch the pie bandits in Dowbrook',
        objective: B('meadow', 'pie_bandits', 100, { type: 'battle', pool: { dune_raider: 4, goblin_grunt: 3 }, title: 'The Great Pie Heist' }), lines: [
        L('npc:jinx', 'Here is the plan. I dress up as a giant pie. The bandits try to steal me. Then you jump out and BONK them!'),
        L('lead', 'That is a terrible plan.'),
        L('npc:jinx', 'Terrible plans are the best plans! Nobody sees them coming!'),
        L('narrator', 'That night, a giant pie waddles into the village square. The pie bandits cannot believe their luck.'),
      ] },
      { id: 'jinx_4', title: 'Festival of Fools', marker: null, objective: null, goal: 'Alex\'s tale is complete!', lines: [
        L('narrator', 'The pie bandits are tied up with ribbons. Blue ribbons. The chickens approve.'),
        L('npc:elder', '...Well. I suppose the blue chickens WERE for a good cause. They can stay blue. They look happier.'),
        L('npc:jinx', 'Granny Maple, you are my favourite audience! Next week: purple cows!'),
        L('npc:elder', 'Absolutely not.'),
        L('npc:jinx', '{lead}, your camp is far too serious. You need a jester. Lucky you, I am available!'),
      ] },
    ],
  },
  {
    id: 'sylas', npc: 'sylas', title: 'The Lost Companion', after: 'c1_granny', pet: true,
    blurb: 'Your pet chased a glowing moth into the deep woods. Only the forest\'s guardian knows where it went.',
    steps: [
      { id: 'sylas_1', title: 'A Missing Friend', marker: 'glimmerwood', objective: { explore: 'glimmerwood' }, goal: 'Search Glimmerwood for your pet', lines: [
        L('wren', '{lead}! Bad news! {pet} chased a glowing moth into the woods this morning and never came back!'),
        L('lead', 'What? {pet}! Which way did they go?'),
        L('wren', 'Toward Glimmerwood. The trees there are huge, and it is so easy to get lost. Hurry!'),
      ] },
      { id: 'sylas_2', title: 'The Elven Guardian', marker: 'glimmerwood', meets: ['sylas'], objective: { quest: 'sylas_1' }, goal: 'Bring Sylas 3 Glow Moss (Bonds page)', lines: [
        L('narrator', 'Deep in Glimmerwood, an arrow thunks into a tree right in front of the party.'),
        L('npc:sylas', 'Halt. You stomp through my forest like a herd of boars. State your business.'),
        L('lead', 'We are looking for {pet}! Small, cute, probably chasing a moth.'),
        L('npc:sylas', '...Ah. The little one who bit my boot. It went deeper, following a glow moth into the old trees.'),
        L('npc:sylas', 'I am Sylas, guardian of these woods. Bring me Glow Moss, and I will brew a tracking charm. Quickly.'),
      ] },
      { id: 'sylas_3', title: 'Tracks in the Thicket', marker: 'thicket', meets: ['sylas'], objective: { explore: 'thicket' }, goal: 'Follow the trail through Tanglewood Thicket', lines: [
        L('npc:sylas', 'The charm glows... the trail bends east, through Tanglewood Thicket. Odd. Moths never fly that far.'),
        L('npc:sylas', 'Unless something was CARRYING them. Something with too many legs.'),
        L('lead', 'Spiders?!'),
        L('npc:sylas', 'Silkfang spiders. They wrap up anything that glows. Your little friend glows nicely in the moonlight.'),
      ] },
      { id: 'sylas_4', title: 'The Silkfang Nest', marker: 'glimmerwood', goal: 'Rescue your pet from the Silkfang nest in Glimmerwood',
        objective: B('glimmerwood', 'silkfang', 250, { type: 'battle', pool: { cave_spider: 5, spiderling: 3, gloom_wolf: 1 }, title: 'Rescue in the Silkfang Nest' }), lines: [
        L('narrator', 'The trail ends in a hollow full of silver webs. In the middle hangs a small cocoon... and it is wriggling.'),
        L('pet', '(A tiny, very angry squeak!)'),
        L('lead', '{pet}! Hold on, we are coming!'),
        L('npc:sylas', 'Together, then. Cut the webs, not the cocoon. And mind the big ones.'),
      ] },
      { id: 'sylas_5', title: 'Home Again', marker: null, objective: null, goal: 'Sylas\'s tale is complete!', lines: [
        L('narrator', 'The last spider scuttles away. Sylas slices the cocoon open with one careful cut.'),
        L('pet', '(Happy squeaks! {pet} leaps straight into your arms.)'),
        L('npc:sylas', 'Your companion is brave. It bit three spiders. And me. Again.'),
        L('npc:sylas', 'My forest is quieter than I like these days. Perhaps... I could walk with your camp a while.'),
      ] },
    ],
  },
  {
    id: 'briar', npc: 'briar', title: 'The Sleepy Bear', after: 'c1_granny',
    blurb: 'The ground in Tanglewood rumbles every night. Granny says earthquake. Kobi says snoring.',
    steps: [
      { id: 'briar_1', title: 'Something Snores', marker: 'thicket', objective: { explore: 'thicket' }, goal: 'Explore Tanglewood Thicket', lines: [
        L('wren', 'The ground in Tanglewood keeps rumbling. Granny thinks it is an earthquake. Kobi thinks it is something snoring.'),
        L('npc:pup', 'Wuff! Wuff wuff! (Kobi points his nose at the forest and pretends to snore.)'),
        L('lead', 'A snoring earthquake. Let us find out.'),
      ] },
      { id: 'briar_2', title: 'The Druid and the Bear', marker: 'thicket', meets: ['briar'], objective: { quest: 'briar_1' }, goal: 'Bring Isabel 3 Honeycomb (Bonds page)', lines: [
        L('narrator', 'In a mossy clearing lies an ENORMOUS bear, fast asleep. A druid girl is trying to push him. He does not move.'),
        L('npc:briar', 'Oh! Hello! Sorry about the rumbling. This is Bramble, my bear. He fell asleep three days ago and will not wake up.'),
        L('npc:briar', 'The purple smoke gives him bad dreams. I need something he loves more than sleep to wake him: honey!'),
      ] },
      { id: 'briar_3', title: 'Stampede!', marker: 'thicket', goal: 'Stop the bramble boar stampede in Tanglewood',
        objective: B('thicket', 'boar_stampede', 160, { type: 'battle', pool: { bramble_boar: 6, gloom_wolf: 2 }, title: 'The Bramble Stampede' }), lines: [
        L('narrator', 'Bramble sniffs the honey, opens one eye, eats it all in one bite... and falls asleep again.'),
        L('npc:briar', 'Well, he is smiling now. That is something.'),
        L('npc:briar', 'Oh no. Hear that? Without Bramble guarding the woods, the gloom-touched boars are stampeding toward Dowbrook!'),
        L('lead', 'Then we stop them ourselves!'),
      ] },
      { id: 'briar_4', title: 'Bramble Wakes Up', marker: null, objective: null, goal: 'Isabel\'s tale is complete!', lines: [
        L('narrator', 'The last boar crashes into a bush. Behind you, the ground shakes. Bramble is AWAKE, and he looks very proud of you.'),
        L('npc:briar', 'He woke up when he heard you fighting for his forest! He wanted to help. He was just... very slow about it.'),
        L('npc:briar', 'We would like to come with you. Bramble can carry the heavy stuff. And the light stuff. And you.'),
      ] },
    ],
  },
  {
    id: 'kit', npc: 'kit', title: 'Stop, Thief!', after: 'c1_granny',
    blurb: 'Coins keep vanishing from your explorers\' pouches. The footprints lead to the quarry, and they are very small and very fast.',
    steps: [
      { id: 'kit_1', title: 'Light Fingers', marker: 'quarry', objective: { explore: 'quarry' }, goal: 'Explore Pebblerock Quarry', lines: [
        L('wren', '{lead}, someone keeps stealing Gold Tokens from our parties\' pouches on the road home!'),
        L('npc:goblin', 'Not Snik! Snik only steals buttons! ...Snik means TRADES. Snik trades buttons.'),
        L('npc:goblin', 'But Snik saw a girl with golden gloves. Fast like a squirrel. She hides in the quarry. Snik wants his buttons back too!'),
      ] },
      { id: 'kit_2', title: 'The Gold Thief', marker: 'quarry', meets: ['kit'], objective: { quest: 'kit_1' }, goal: 'Bring Kitty 3 Gold Dust (Bonds page)', lines: [
        L('npc:kit', 'Steal? Me? I "liberated" those coins. They looked bored in your pouch.'),
        L('lead', 'Give them back, Kitty.'),
        L('npc:kit', 'I would, but I owe them to the Dune Rats, the meanest gang in the Wilds. I left the gang, and they want a "goodbye fee".'),
        L('npc:kit', 'Help me pay them off with Gold Dust, and I will return every coin. Thief\'s honour. That is a real thing. Mostly.'),
      ] },
      { id: 'kit_3', title: 'The Dune Rats\' Ambush', marker: 'harbor', goal: 'Protect Kitty from the Dune Rats at Saltwind Harbor',
        objective: B('harbor', 'dune_rats', 140, { type: 'battle', pool: { dune_raider: 5, goblin_archer: 2 }, title: 'The Dune Rats\' Ambush' }), lines: [
        L('narrator', 'At the harbour, Kitty hands over the Gold Dust. The bandit boss pockets it... and grins.'),
        L('npc:kit', 'Ah. I see. You were never going to let me go, were you?'),
        L('npc:kit', 'Good thing I brought friends! {lead}, they are all yours. I will be... strategically over here!'),
      ] },
      { id: 'kit_4', title: 'Thief of Hearts', marker: null, objective: null, goal: 'Kitty\'s tale is complete!', lines: [
        L('narrator', 'The Dune Rats flee to their boat. Kitty waves them goodbye... with their own coin purse.'),
        L('npc:kit', 'Oops. It must have slipped into my glove. Anyway! Here are your coins back. All of them. Minus a tiny finder\'s fee.'),
        L('lead', 'Kitty.'),
        L('npc:kit', 'Fine, ALL of them. You are no fun. ...Actually, you are a lot of fun. Can I stay? I will only steal your heart. And maybe a snack.'),
      ] },
    ],
  },
  {
    id: 'hana', npc: 'hana', title: 'Tea for the Grumpy', after: 'c1_granny',
    blurb: 'A tiny tea house opened in Dowbrook. Its tea tastes grumpy, and its owner is not having it.',
    steps: [
      { id: 'hana_1', title: 'Bitter Tea', marker: 'meadow', objective: { explore: 'meadow' }, goal: 'Explore Dowbrook Village', lines: [
        L('wren', 'A tiny tea house opened in Dowbrook! But everyone says the tea tastes... grumpy. Like the purple smoke got into it.'),
        L('lead', 'Grumpy tea? We have to try that.'),
      ] },
      { id: 'hana_2', title: 'The Tea House Girl', marker: 'meadow', meets: ['hana'], objective: { quest: 'hana_1' }, goal: 'Bring Hana 4 Herbs (Bonds page)', lines: [
        L('npc:hana', 'Welcome, welcome! Please sit. Please do not drink the tea. It is terrible today.'),
        L('npc:hana', 'I am Hana. My travelling tea house serves happiness in a cup. But the Gloom made my leaves bitter. Even the cookies are sad.'),
        L('npc:hana', 'Fresh herbs from the Wilds might save my blend. Would you bring me some?'),
      ] },
      { id: 'hana_3', title: 'Moon Blossom', marker: 'moonwell', meets: ['hana'], objective: { explore: 'moonwell' }, goal: 'Pick moon blossoms at the Moonwell Shrine', lines: [
        L('npc:hana', 'Better! Much better! But still missing something. A little sweetness. A little light.'),
        L('npc:hana', 'Old tea masters spoke of "moon blossom tea", made with petals from a shrine where the moon drinks. Do you know such a place?'),
        L('lead', 'The Moonwell Shrine! Let us go and pick some.'),
      ] },
      { id: 'hana_4', title: 'The Perfect Cup', marker: null, objective: null, goal: 'Hana\'s tale is complete!', lines: [
        L('narrator', 'Hana pours the new tea. Moon petals swirl in the cup, and the smell of spring fills the tea house.'),
        L('npc:elder', 'Oh my. Oh MY. This tastes like my grandmother\'s garden.'),
        L('npc:hana', 'Everyone is smiling! Even Granny Maple! ESPECIALLY Granny Maple!'),
        L('npc:hana', 'A tea house can travel anywhere. Even to a camp full of tired heroes. May I come along, {lead}? I make excellent snacks.'),
      ] },
    ],
  },
  {
    id: 'zahra', npc: 'zahra', title: 'The Sun Dance', after: 'c1_legend',
    blurb: 'A desert dancer crossed the sea to find a lost dance. The old sun temple may still remember the steps.',
    steps: [
      { id: 'zahra_1', title: 'Drums at the Harbor', marker: 'harbor', objective: { explore: 'harbor' }, goal: 'Explore Saltwind Harbor', lines: [
        L('wren', 'A desert caravan ship arrived at Saltwind Harbor! Music, drums and a dancer who spins like a sunbeam.'),
        L('npc:merchant', 'I sold her three pots! Well, she bought one. Well, she looked at one. It was a great look!'),
      ] },
      { id: 'zahra_2', title: 'The Desert Dancer', marker: 'harbor', meets: ['zahra'], objective: { quest: 'zahra_1' }, goal: 'Bring Zahra 3 Gold Dust (Bonds page)', lines: [
        L('npc:zahra', 'Welcome, sun-friend! I am Zahra, dancer of the Golden Dunes. Every step I take, I take for the sun.'),
        L('npc:zahra', 'My oasis is drying up. The old songs say only the Sun Dance of the Keepers can wake its spring again.'),
        L('npc:zahra', 'The dance is carved on a temple wall in these lands. But first, my bells! Bring Gold Dust, and I will make new ones.'),
      ] },
      { id: 'zahra_3', title: 'The Dancing Dead', marker: 'ruins', goal: 'Learn the Sun Dance in the Old Sun Ruins',
        objective: B('ruins', 'dancing_bones', 240, { type: 'battle', pool: { skeleton_warrior: 4, skeleton_archer: 2, mummy: 2 }, title: 'The Dancing Dead' }), lines: [
        L('narrator', 'In the temple\'s sun hall, Zahra finds the carving: a dancer under a blazing sun. She begins to dance.'),
        L('narrator', 'With every step the floor glows... and the old temple skeletons rattle awake, clicking their bones in rhythm.'),
        L('npc:zahra', 'They want to dance too! ...With swords. Oh. That is a battle dance! Keep the rhythm, sun-friend!'),
      ] },
      { id: 'zahra_4', title: 'Sunrise in the Desert', marker: null, objective: null, goal: 'Zahra\'s tale is complete!', lines: [
        L('narrator', 'The last skeleton bows politely and falls apart. Warm golden sunlight floods the hall.'),
        L('npc:zahra', 'I have it! The whole dance! Every step, every spin!'),
        L('npc:hermit', 'Child, the Sun Dance does not need a temple. It only needs a dancer who carries the sun inside.'),
        L('npc:zahra', 'Then I will send the dance home with my caravan, and stay where the adventure is. {lead}, shall we dance into battle together?'),
      ] },
    ],
  },
  {
    id: 'celeste', npc: 'celeste', title: 'The Queen\'s Fireflies', after: 'c2_guardian',
    blurb: 'Thousands of fireflies flying in perfect little squares. Someone from a royal court is drilling them.',
    steps: [
      { id: 'celeste_1', title: 'Lights in Glimmerwood', marker: 'glimmerwood', objective: { explore: 'glimmerwood' }, goal: 'Explore Glimmerwood', lines: [
        L('wren', 'Strange news from Glimmerwood: thousands of fireflies, all flying in perfect little squares. Like soldiers.'),
        L('npc:hermit', 'Fireflies do not march. Unless someone taught them to. Someone from a royal court, perhaps...'),
        L('lead', 'Let us go and see who is training fireflies.'),
      ] },
      { id: 'celeste_2', title: 'The Court Mage', marker: 'glimmerwood', meets: ['celeste'], objective: { quest: 'celeste_1' }, goal: 'Bring Alice 4 Herbs (Bonds page)', lines: [
        L('npc:celeste', 'Left, two, three! Glow, two, three! Oh! Visitors. Do excuse me, I am drilling the Royal Firefly Guard.'),
        L('npc:celeste', 'I am Alice, Court Mage to the Queen of Lumenhall. The Queen\'s lantern broke, and her fireflies flew all the way here.'),
        L('npc:celeste', 'But the Gloom makes them sick and dim. I must heal them before the Night Festival. Could you bring me healing herbs?'),
      ] },
      { id: 'celeste_3', title: 'Wisps Among the Fireflies', marker: 'glimmerwood', goal: 'Drive the shadow wisps out of Glimmerwood',
        objective: B('glimmerwood', 'wisp_swarm', 250, { type: 'battle', pool: { shadow_wisp: 5, storm_sprite: 2, gloom_wolf: 1 }, title: 'The Wisp Swarm' }), lines: [
        L('npc:celeste', 'The herbs work! They glow again! Now the problem: shadow wisps keep eating their light.'),
        L('npc:celeste', 'A healer heals. But a COURT mage also knows when to fight. Firefly Guard, formation!'),
        L('lead', 'Let us clear those wisps out.'),
      ] },
      { id: 'celeste_4', title: 'The Night Festival', marker: null, objective: null, goal: 'Alice\'s tale is complete!', lines: [
        L('narrator', 'The wisps scatter. Thousands of fireflies rise over Glimmerwood like a slow golden snowfall.'),
        L('npc:celeste', 'Look at them! They are not going back to the lantern. They want to stay here, free.'),
        L('npc:celeste', 'The Queen will be furious. She can buy candles. ...I think I will stay too.'),
        L('npc:celeste', 'Every camp needs a healer, does it not? And a very well-trained army of fireflies.'),
      ] },
    ],
  },
  {
    id: 'nyx', npc: 'nyx', title: 'Purple Is Not Evil', after: 'c2_guardian',
    blurb: 'A purple witch flies over Dowbrook every midnight. Granny Maple is sure she is behind the purple smoke.',
    steps: [
      { id: 'nyx_1', title: 'The Purple Witch', marker: 'moonwell', objective: { explore: 'moonwell' }, goal: 'Explore Moonwell Shrine', lines: [
        L('npc:elder', 'There is a WITCH flying over Dowbrook at night! Purple sparks everywhere! She must be the one making the purple smoke!'),
        L('lead', 'Purple sparks, purple smoke... it does sound suspicious.'),
        L('npc:elder', 'She lands at the Moonwell every midnight. Go and give her a piece of my mind. And this rolling pin.'),
      ] },
      { id: 'nyx_2', title: 'A Misunderstood Witch', marker: 'moonwell', meets: ['nyx'], objective: { quest: 'nyx_1' }, goal: 'Bring Emma 3 Shadow Dust (Bonds page)', lines: [
        L('npc:nyx', 'Purple smoke? THAT sludge? Please. My purple is prettier. Look. LOOK at this sparkle.'),
        L('lead', 'So you are not behind the Gloom?'),
        L('npc:nyx', 'I have been FIGHTING it. Every night. Alone. While the whole village calls me names.'),
        L('npc:nyx', 'If you want to help, bring me Shadow Dust. I can turn the Gloom\'s own dust against it.'),
      ] },
      { id: 'nyx_3', title: 'Midnight at the Moonwell', marker: 'moonwell', goal: 'Fight the Gloom with Emma at the Moonwell',
        objective: B('moonwell', 'gloom_coven', 260, { type: 'battle', pool: { gloom_shaman: 4, shadow_wisp: 3, gloom_wolf: 2 }, title: 'Midnight at the Moonwell' }), lines: [
        L('npc:nyx', 'Tonight the shamans come to drink the Moonwell\'s light. Tonight, they meet me. And you.'),
        L('npc:nyx', 'Spirits of the night, wake up! We have guests to scare.'),
        L('lead', 'Ready when you are, Emma!'),
      ] },
      { id: 'nyx_4', title: 'Pie and Apologies', marker: null, objective: null, goal: 'Emma\'s tale is complete!', lines: [
        L('narrator', 'The shamans flee, chased by a swarm of giggling purple spirits.'),
        L('npc:elder', '...So the purple witch was protecting us all along. Well. I baked an apology pie.'),
        L('npc:nyx', 'Pie? For me? Nobody has ever baked me a pie.'),
        L('npc:elder', 'Then you have been friends with all the wrong people, dear. Eat.'),
        L('npc:nyx', 'Apology... accepted. Pie... also accepted. Your camp is not so bad, {lead}.'),
      ] },
    ],
  },
  {
    id: 'coralie', npc: 'coralie', title: 'The Sea Witch\'s Song', after: 'c2_guardian',
    blurb: 'Marlo swears a sea witch moved into the wreck. Sea witches steal voices and curse boats. Supposedly.',
    steps: [
      { id: 'coralie_1', title: 'A Witch in the Cove', marker: 'wreck', objective: { explore: 'wreck' }, goal: 'Explore Shipwreck Cove', lines: [
        L('npc:fisher', 'There is a SEA WITCH in Shipwreck Cove. Green hair, a staff of coral, eyes like the deep sea.'),
        L('npc:fisher', 'My grandmother said sea witches steal voices and curse boats. Go and see, youngster. I will stay right here. Safely.'),
      ] },
      { id: 'coralie_2', title: 'Mary', marker: 'wreck', meets: ['coralie'], objective: { quest: 'coralie_1' }, goal: 'Bring Mary 6 Seashells (Bonds page)', lines: [
        L('npc:coralie', 'Curse boats? Steal voices? Darling, I am a sea witch, not a pirate. I only curse people who litter on my beach.'),
        L('npc:coralie', 'I am Mary. The Gloom poisoned the tide where I live, so I moved into this wreck. It has a lovely view. Of more wreck.'),
        L('npc:coralie', 'My shell chimes call the fish home every evening, but the storm smashed them. Bring me Seashells, and I will make new ones.'),
      ] },
      { id: 'coralie_3', title: 'The Gloom Tide', marker: 'wreck', goal: 'Hold back the gloom tide at Shipwreck Cove',
        objective: B('wreck', 'tide_crabs', 280, { type: 'battle', pool: { sand_scorpion: 5, ice_wraith: 2, gloom_shaman: 1 }, title: 'The Gloom Tide' }), lines: [
        L('narrator', 'The new chimes sing. Fish dance in the waves... and something dark rolls in with the tide.'),
        L('npc:coralie', 'Gloom crabs! They ride the purple tide and pinch everything shiny. Including my chimes!'),
        L('npc:coralie', 'Shall we show them a real wave? Stand behind me, darlings. Or beside me. Just not in front.'),
      ] },
      { id: 'coralie_4', title: 'Friends of the Tide', marker: null, objective: null, goal: 'Mary\'s tale is complete!', lines: [
        L('narrator', 'Mary raises her staff. A clean blue wave sweeps the beach and carries the gloom away.'),
        L('npc:fisher', '...Well. I was wrong about sea witches. Sorry, miss. Want some fish?'),
        L('npc:coralie', 'I would LOVE some fish. Not to eat. To talk to. They have such good gossip.'),
        L('npc:coralie', 'Your camp is far from the sea, {lead}. But I think I would like to visit. Often. Maybe forever.'),
      ] },
    ],
  },
  {
    id: 'vesper', npc: 'vesper', title: 'Night of the Count', after: 'c2_guardian',
    blurb: 'Bats over the sun temple, and a hunter who has chased the legendary Count across five kingdoms.',
    steps: [
      { id: 'vesper_1', title: 'Bats at the Temple', marker: 'ruins', objective: { explore: 'ruins' }, goal: 'Explore the Old Sun Ruins', lines: [
        L('wren', 'The Old Sun Ruins have a new problem: bats. Thousands of bats. And someone hunting them with a crossbow.'),
        L('npc:rivals', 'She shot my lunch! She said it "looked suspicious"! It was a garlic sausage! It was FINE!'),
        L('lead', 'A vampire hunter in the ruins... let us meet her.'),
      ] },
      { id: 'vesper_2', title: 'The Vampire Hunter', marker: 'ruins', meets: ['vesper'], objective: { quest: 'vesper_1' }, goal: 'Bring Vesper 3 Silver Ore (Bonds page)', lines: [
        L('npc:vesper', 'Stop right there. Show me your teeth. ...Hm. Normal teeth. You may pass.'),
        L('npc:vesper', 'I am Vesper, hunter of the night. I have tracked the Count across five kingdoms, and his bats lead here.'),
        L('npc:vesper', 'Tonight I end it. But my stakes are dull, and the Count fears only silver. Bring me Silver Ore.'),
      ] },
      { id: 'vesper_3', title: 'The Count\'s Guard', marker: 'ruins', goal: 'Storm the Count\'s crypt in the Old Sun Ruins',
        objective: B('ruins', 'count_guard', 260, { type: 'elite', elite: 'cursed_knight', pool: { vampire_bat: 6, skeleton_warrior: 2 }, title: 'The Count\'s Guard', biome: 'castle' }), lines: [
        L('narrator', 'At midnight the bats pour out of the temple crypt like black smoke. Behind them marches a cursed knight.'),
        L('npc:vesper', 'The Count\'s guard. Silver stakes ready. Keep your necks covered.'),
        L('lead', 'Where is the Count himself?'),
        L('npc:vesper', 'Somewhere behind all those bats. Let us make a door.'),
      ] },
      { id: 'vesper_4', title: 'The Terrible Count', marker: null, objective: null, goal: 'Vesper\'s tale is complete!', lines: [
        L('narrator', 'In the deepest crypt, on a tiny velvet pillow, sits the Count: a very old, very small, very fluffy bat.'),
        L('npc:vesper', '...That is the Count? I chased THAT across five kingdoms?'),
        L('narrator', 'The Count squeaks sadly. He only moved here because the cities were too bright for him to sleep.'),
        L('npc:vesper', 'He just wanted the lights off. Ugh. Fine. Nobody hurts him. He can keep the crypt.'),
        L('npc:vesper', 'Five kingdoms for a fluffy bat. I need a new hunt, {lead}. And maybe some friends. Do not tell anyone.'),
      ] },
    ],
  },
  {
    id: 'mei', npc: 'mei', title: 'The Jade Letter', after: 'c2_guardian',
    blurb: 'A courier faster than the wind is asking everyone the same question: are you the bravest hero in the Wilds?',
    steps: [
      { id: 'mei_1', title: 'A Swallow on the Wind', marker: 'moonwell', objective: { explore: 'moonwell' }, goal: 'Explore Moonwell Shrine', lines: [
        L('wren', 'A girl in green zipped past my map table so fast she took my hat with her! She dropped this jade feather.'),
        L('npc:spirit', 'Ooh, a jade feather! A swallow-girl came to my well this morning. She asked everyone the same question!'),
        L('lead', 'What question?'),
        L('npc:spirit', '"Are you the bravest hero in the Wilds?" I said no, I am a moon spirit. She looked very disappointed.'),
      ] },
      { id: 'mei_2', title: 'The Jade Swallow', marker: 'moonwell', meets: ['mei'], objective: { quest: 'mei_1' }, goal: 'Bring Mei 2 Emerald Shards (Bonds page)', lines: [
        L('npc:mei', 'You! Are you the bravest hero in the Wilds? You look brave. A little short. Brave-short.'),
        L('npc:mei', 'I am Mei, the Jade Swallow, fastest courier of the Eastern Isles. I carry a jade letter for "the bravest hero in the Wilds".'),
        L('npc:mei', 'But the jade seal only opens for the right person, and it needs jade to glow. Bring me green gems, and we will test you!'),
      ] },
      { id: 'mei_3', title: 'The Test of Courage', marker: 'moonwell', goal: 'Pass Mei\'s test of courage at the Moonwell',
        objective: B('moonwell', 'storm_test', 260, { type: 'elite', elite: 'stone_gargoyle', pool: { harpy: 4, storm_sprite: 3 }, title: 'The Test of Courage', biome: 'sky' }), lines: [
        L('npc:mei', 'The seal glows when you are near! But a courier must be sure. The letter says: "The bravest will face the storm."'),
        L('narrator', 'Right on cue, storm clouds swirl over the Moonwell, and a stone gargoyle shakes off its moss.'),
        L('npc:mei', 'Oh. I did not think the letter meant a REAL storm. Well! Show me that courage!'),
      ] },
      { id: 'mei_4', title: 'Find Friends', marker: null, objective: null, goal: 'Mei\'s tale is complete!', lines: [
        L('narrator', 'The storm clears. With a soft click, the jade seal opens by itself.'),
        L('npc:mei', 'It says... "Dear Mei. You fly so fast that you never stay anywhere. Find the bravest hero and stay with them. Make friends. Love, Grandma."'),
        L('npc:mei', '...The letter was for ME? Grandma tricked me! Across the whole sea!'),
        L('npc:mei', 'Well. A courier always completes the delivery. {lead}, I am staying. Grandma\'s orders.'),
      ] },
    ],
  },
  {
    id: 'rurik', npc: 'rurik', title: 'The Rune That Would Not Glow', after: 'c2_hob',
    blurb: 'Someone is carving runes in the old temple at night. Upside-down runes. Old Hob is very upset.',
    steps: [
      { id: 'rurik_1', title: 'Sparks in the Ruins', marker: 'ruins', objective: { explore: 'ruins' }, goal: 'Explore the Old Sun Ruins', lines: [
        L('npc:hermit', 'Someone is carving runes in the Old Sun Ruins at night. Bad runes. Upside-down runes. It hurts my old eyes.'),
        L('lead', 'Is that dangerous?'),
        L('npc:hermit', 'An upside-down sun rune once turned a teapot into a very angry teapot. Please, go and look.'),
      ] },
      { id: 'rurik_2', title: 'The Runesmith', marker: 'ruins', meets: ['rurik'], objective: { quest: 'rurik_1' }, goal: 'Bring Rurik 3 Rune Stones (Bonds page)', lines: [
        L('npc:rurik', 'Upside down? It is NOT upside down. It is... artistically rotated.'),
        L('npc:rurik', 'Rurik, runesmith. I carve runes into my bullets. Fire rune, frost rune, very-loud rune. But the Sun Rune will not glow for me.'),
        L('npc:rurik', 'The Keepers\' runes are carved here. I need blank Rune Stones to practise on. Many. I break a lot of them.'),
      ] },
      { id: 'rurik_3', title: 'Rune Gone Wrong', marker: 'ruins', goal: 'Calm the guardian that Rurik\'s rune woke up',
        objective: B('ruins', 'rune_guardian', 240, { type: 'elite', elite: 'ruin_guardian', pool: { skeleton_warrior: 3, skeleton_archer: 2 }, title: 'Rune Gone Wrong' }), lines: [
        L('narrator', 'Rurik carves his hundredth rune. It glows! Gold! Bright! ...and the temple\'s last stone guardian opens its eyes.'),
        L('npc:rurik', 'Ah. Hm. That one was maybe a WAKE-UP rune.'),
        L('npc:rurik', 'Good news: the Sun Rune works! Bad news: so does everything else. Run! No, fight! Fight is better!'),
      ] },
      { id: 'rurik_4', title: 'Friends Hold the Ladder', marker: null, objective: null, goal: 'Rurik\'s tale is complete!', lines: [
        L('narrator', 'The guardian settles back to sleep. Rurik carefully carves a small sun on his rifle. It shines warm and steady.'),
        L('npc:hermit', 'Not bad, young dwarf. The Keepers carved that rune with patience. And with friends holding the ladder.'),
        L('npc:rurik', 'Friends holding the ladder... THAT was the secret? Ten years, and that was the secret?'),
        L('npc:rurik', 'Then Rurik needs friends! {lead}, your camp has many ladders, yes? And many friends?'),
      ] },
    ],
  },
  {
    id: 'nive', npc: 'nive', title: 'The Glowing Snowball', after: 'c2_runes',
    blurb: 'A snow scholar crossed three mountains to find a snowball that glows. It keeps rolling away.',
    steps: [
      { id: 'nive_1', title: 'A Letter by Snow Owl', marker: 'frostvein', objective: { explore: 'frostvein' }, goal: 'Explore Frostvein Lake', lines: [
        L('narrator', 'A fluffy white owl lands on the map table, drops a letter and falls asleep.'),
        L('wren', 'It says: "Dear brave camp. I seek a GLOWING SNOWBALL that fell from the sky near Frostvein Lake. Please help. Bring mittens. Love, Nova, Snow Scholar."'),
        L('lead', 'A glowing snowball? That sounds made up.'),
        L('wren', 'There is a drawing! With sparkles! Okay, it does look made up. But she sounds nice. Let us go!'),
      ] },
      { id: 'nive_2', title: 'The Snow Scholar', marker: 'frostvein', meets: ['nive'], objective: { quest: 'nive_1' }, goal: 'Bring Nova 3 Frost Crystals (Bonds page)', lines: [
        L('npc:nive', 'You came! You really came! Hello, I am Nova. I study snow. All of it. Every flake.'),
        L('npc:nive', 'Three nights ago, a light fell from the sky and rolled into a snowdrift. Now there is a snowball that GLOWS.'),
        L('npc:nive', 'I followed it, but it rolls away whenever I come close. It is shy! Or rude. Science will tell.'),
        L('npc:nive', 'My snow-lens can see its glowing trail, but it needs Frost Crystals. Could you find three?'),
      ] },
      { id: 'nive_3', title: 'The Glowing Trail', marker: 'frostpeak', meets: ['nive'], objective: { explore: 'frostpeak' }, goal: 'Follow the glow to Frostpeak Sanctum', lines: [
        L('npc:nive', 'The lens works! Look, look! A trail of tiny glowing marks in the snow. Snowball-prints!'),
        L('npc:nive', 'It climbed all the way up to Frostpeak Sanctum. How does a snowball climb? I must know!'),
        L('lead', 'Frostpeak is dangerous. Stay behind us.'),
        L('npc:nive', 'Behind you, yes. Taking notes, also yes.'),
      ] },
      { id: 'nive_4', title: 'Big Snuggles', marker: 'frostpeak', goal: 'Win the glowing snowball back from the yeti',
        objective: B('frostpeak', 'snuggles', 620, { type: 'elite', elite: 'snuggles_yeti', pool: { yeti_cub: 4, ice_wraith: 2 }, title: 'Big Snuggles the Yeti', biome: 'snow' }), lines: [
        L('narrator', 'At the top of Frostpeak, a huge yeti sits in the snow, cuddling the glowing snowball like a teddy bear.'),
        L('npc:nive', 'Oh no. Oh no no no. That is Big Snuggles. He keeps everything that glows. Last winter he kept the moon\'s reflection for a week.'),
        L('lead', 'Can we ask nicely?'),
        L('narrator', 'Big Snuggles growls, squeezes the snowball tighter and calls his whole family.'),
        L('npc:nive', 'That is a no! That is a very loud no!'),
      ] },
      { id: 'nive_5', title: 'A Star in the Snow', marker: null, objective: null, goal: 'Nova\'s tale is complete!', lines: [
        L('narrator', 'Big Snuggles drops the snowball and sulks off. In Nova\'s mittens the snow melts away... and reveals a tiny, sleepy star.'),
        L('npc:nive', 'A fallen star! It wrapped itself in snow to stay safe until it could fly home!'),
        L('npc:nive', 'My research is... MAGNIFICENT. But wait. If I keep it, it can never go home.'),
        L('narrator', 'Nova lifts her hands. The little star blinks, rises and settles back among its friends in the sky.'),
        L('npc:nive', 'Goodbye, little one. ...Hey, {lead}. Is there room in your camp for a scholar who studies snow AND stars?'),
      ] },
    ],
  },
  {
    id: 'morgash', npc: 'morgash', title: 'Three Duels of Morgash', after: 'c2_mist',
    blurb: 'A shadow orc who hunts the strongest warriors has picked you. He will not stop until he loses three times.',
    steps: [
      { id: 'morgash_1', title: 'A Shadow That Follows', marker: 'ruins', objective: { explore: 'ruins' }, goal: 'Explore the Old Sun Ruins', lines: [
        L('wren', 'Our parties keep seeing a huge shadow near the Old Sun Ruins. Orc-shaped. Grumpy-shaped.'),
        L('npc:rivals', 'Big orc, black armour, eyes like blue fire? He beat my whole crew with one hand. He was eating a sandwich with the other.'),
        L('lead', 'Did he hurt anyone?'),
        L('npc:rivals', 'Only our pride. He said: "Too weak. Send someone stronger." I think he meant you.'),
      ] },
      { id: 'morgash_2', title: 'Duel One: The Ruins', marker: 'ruins', meets: ['morgash'], goal: 'Win the first duel against Morgash (1 / 3)',
        objective: B('ruins', 'morgash_1', 300, { type: 'elite', elite: 'morgash_duel1', pool: { shadow_orc: 4, skeleton_warrior: 2 }, title: 'Duel One: Morgash' }), lines: [
        L('narrator', 'A cold wind blows through the ruins. Blue eyes glow in the dark.'),
        L('npc:morgash', 'I am Morgash of the Shadow Clan. I hunt the strongest warriors in every land.'),
        L('npc:morgash', 'You. You smell... strong. Strong-ISH. Let us find out.'),
        L('lead', 'We do not want to fight you.'),
        L('npc:morgash', 'Everyone says that. Then they fight me. Shadow Clan! Show them how we say hello!'),
      ] },
      { id: 'morgash_3', title: 'Duel Two: The Lair', marker: 'lair', goal: 'Win the rematch with Morgash at Gloomfang Lair (2 / 3)',
        objective: B('lair', 'morgash_2', 470, { type: 'elite', elite: 'morgash_duel2', pool: { shadow_orc: 5, gloom_wolf: 2 }, title: 'Duel Two: Morgash Returns' }), lines: [
        L('narrator', 'Morgash staggers back, rubs his jaw... and laughs like a rockslide.'),
        L('npc:morgash', 'Lucky hit. Very lucky. The shadows were in my eyes.'),
        L('lead', 'You literally live in the shadows.'),
        L('npc:morgash', 'REMATCH. My home ground: Gloomfang Lair. Bring your best, or bring a big bandage.'),
      ] },
      { id: 'morgash_4', title: 'Duel Three: The Volcano', marker: 'ember', goal: 'Win the final duel with Morgash at Emberforge Crater (3 / 3)',
        objective: B('ember', 'morgash_3', 640, { type: 'elite', elite: 'morgash_duel3', pool: { shadow_orc: 5, fire_imp: 2 }, title: 'Duel Three: Morgash Unchained' }), lines: [
        L('npc:morgash', 'Twice. You beat Morgash TWICE. My grandfather would faint. Then he would challenge you.'),
        L('npc:morgash', 'Shadow Clan law: the third duel decides everything. At the volcano, where my clan was born.'),
        L('npc:morgash', 'No holding back this time. Not even my sandwich hand.'),
        L('lead', 'Fine. But when we win, you stop picking fights with everyone.'),
        L('npc:morgash', 'IF you win, little warrior, you may ask Morgash for anything.'),
      ] },
      { id: 'morgash_5', title: 'The Orc Who Yielded', marker: null, objective: null, goal: 'Morgash\'s tale is complete!', lines: [
        L('narrator', 'The third duel ends with Morgash flat on his back, staring up at the smoky sky.'),
        L('npc:morgash', '...Three times. By clan law, Morgash now follows the one who beat him.'),
        L('npc:morgash', 'Do not make it weird. Morgash will carry your bags. Morgash will guard your camp. Morgash will NOT hug.'),
        L('narrator', 'Two seconds later, Morgash hugs everyone.'),
      ] },
    ],
  },
  {
    id: 'hrolf', npc: 'hrolf', title: 'The Frozen Longship', after: 'c3_snik',
    blurb: 'A viking longship frozen in the middle of Frostvein Lake, and an orc who has been waiting three years for spring.',
    steps: [
      { id: 'hrolf_1', title: 'A Ship in the Ice', marker: 'frostvein', objective: { explore: 'frostvein' }, goal: 'Explore Frostvein Lake', lines: [
        L('wren', 'My spyglass found something odd on Frostvein Lake: a viking longship, frozen right in the middle of the ice!'),
        L('npc:hermit', 'Ah, that would be Hrolf. A big orc with a bigger beard, and the loudest singer north of the mountains.'),
        L('npc:hermit', 'His ship froze there three winters ago. He says he is "waiting for spring". Go and say hello. Bring earplugs.'),
      ] },
      { id: 'hrolf_2', title: 'Waiting for Spring', marker: 'frostvein', meets: ['hrolf'], objective: { quest: 'hrolf_1' }, goal: 'Bring Hrolf 6 Coal (Bonds page)', lines: [
        L('npc:hrolf', 'HAH! Visitors! Welcome aboard the Sea Wolf, the finest longship on any frozen lake!'),
        L('lead', 'Hrolf... how long have you been waiting for spring?'),
        L('npc:hrolf', 'Three years. It is a VERY long winter. Longest in history. I am starting to think this lake is cheating.'),
        L('npc:hrolf', 'But you look like clever people! Bring me Coal. Lots of coal. We melt the ice, and Hrolf sails again!'),
      ] },
      { id: 'hrolf_3', title: 'Yetis on Deck', marker: 'frostvein', goal: 'Kick the yetis off Hrolf\'s longship',
        objective: B('frostvein', 'yeti_raiders', 470, { type: 'elite', elite: 'frost_troll', pool: { yeti_cub: 5, frost_wolf: 2 }, title: 'Yetis on Deck', biome: 'snow' }), lines: [
        L('narrator', 'The coal fires crackle. The ice groans, cracks... and a family of yetis climbs out of the ship\'s hold.'),
        L('npc:hrolf', 'HEY! Those are my blankets! They have been living below deck the whole time?!'),
        L('npc:hrolf', 'No wonder it was so warm down there. Shields up, friends! For the Sea Wolf!'),
      ] },
      { id: 'hrolf_4', title: 'Sail Ho!', marker: null, objective: null, goal: 'Hrolf\'s tale is complete!', lines: [
        L('narrator', 'The yetis waddle away in a huff. With a mighty CRACK, the Sea Wolf floats free!'),
        L('npc:hrolf', 'SHE FLOATS! To the open sea! Raise the sail! Row, row, ROW!'),
        L('narrator', 'The Sea Wolf glides across the lake... reaches the far shore... and stops. The lake has no river to the sea.'),
        L('npc:hrolf', '...Hm. Hrolf will carry her to the sea. LATER. First, Hrolf will join your camp. I hear you have soup.'),
      ] },
    ],
  },
  {
    id: 'durgan', npc: 'durgan', title: 'The King Under Copperpick', after: 'c4_grumbo',
    blurb: 'A dwarf king, a crystal golem on his throne, and an old argument about a hat.',
    steps: [
      { id: 'durgan_1', title: 'A King Without a Crown', marker: 'mines', objective: { explore: 'mines' }, goal: 'Explore Copperpick Mines', lines: [
        L('npc:dwarf', 'Bah. Ye want to know who taught me to forge? Durgan. King of the Copperpick dwarves. We... do not talk.'),
        L('lead', 'Why not?'),
        L('npc:dwarf', 'He banished me over a hat. A VERY good hat. Now I hear a crystal golem chased him off his own throne. Hmph. Serves him right.'),
        L('npc:dwarf', '...Go and check he is alright. Not for me. For the hat.'),
      ] },
      { id: 'durgan_2', title: 'The Mountain King', marker: 'mines', meets: ['durgan'], objective: { quest: 'durgan_1' }, goal: 'Bring King Durgan 4 Silver Ore (Bonds page)', lines: [
        L('npc:durgan', 'HALT! Kneel before Durgan, King Under the Mountain! ...Actually, a nod will do. My knees are bad.'),
        L('npc:durgan', 'A crystal golem woke up in the deep hall and sat on my throne. It will not move. I asked politely. With a cannon.'),
        L('npc:durgan', 'My cannon needs proper shot. SILVER shot! Bring me Silver Ore, and we take back my hall.'),
      ] },
      { id: 'durgan_3', title: 'The Golem on the Throne', marker: 'mines', goal: 'Free Durgan\'s throne hall in Copperpick Mines',
        objective: B('mines', 'throne_golem', 320, { type: 'elite', elite: 'crystal_golem', pool: { crystal_golemite: 4, cave_spider: 2 }, title: 'The Golem on the Throne', biome: 'crystal' }), lines: [
        L('npc:durgan', 'Silver shot, loaded! Beard, braided! Crown... still missing. The golem is WEARING it.'),
        L('narrator', 'Deep in the hall, a crystal golem sits on a stone throne, a tiny gold crown balanced on its huge head.'),
        L('npc:durgan', 'Charge! For the mountain! For the crown! For my very comfortable chair!'),
      ] },
      { id: 'durgan_4', title: 'Two Old Beards', marker: null, objective: null, goal: 'Durgan\'s tale is complete!', lines: [
        L('narrator', 'The golem crumbles into glittering gravel. Durgan dusts off his crown and sits down with a happy sigh.'),
        L('npc:dwarf', '...Bah. Ye are alive, then.'),
        L('npc:durgan', 'Grumbo. You came. ...It was a terrible hat.'),
        L('npc:dwarf', 'It was a GREAT hat.'),
        L('narrator', 'The two old dwarves argue for an hour. Then they hug. Then they argue about the hug.'),
        L('npc:durgan', '{lead}, a king should see the world beyond his mountain. Make room in your camp for royalty!'),
      ] },
    ],
  },
];
export const ARC_BY_ID = Object.fromEntries(ARCS.map((a) => [a.id, a]));
/** Step id -> {arc, index, step}; every step also carries side (arc id) + index (in its tale). */
export const ARC_STEP_BY_ID = {};
for (const a of ARCS) a.steps.forEach((s, i) => { s.side = a.id; s.index = i; ARC_STEP_BY_ID[s.id] = { arc: a, index: i, step: s }; });
