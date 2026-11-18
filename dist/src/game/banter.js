// V5.1 banter: characters near each other talk. Rooms: updateBanter(world, dt) (one call from world.update) runs
// short 2-3 line exchanges between nearby heroes (players, CPU allies, summons, spirits) mixed with emotes
// (game/emotes.js), driven by context: a kill streak, low HP / a fall, a revive, a boss intro, a flag capture, the room
// clear and calm moments. Rate-limited (global gap + per-context cooldowns) and silent in heavy combat. Player emotes:
// input.emotePressed(dev) -> emote on the player's hero; CPU allies / summons / spirits nearby answer with an emote
// (sometimes a line). Camp helpers (campScript / campTick) are used by scenes/hub_npc.js.
// All lines are English source; speech goes through Player.say / HubActor.say (translated: src/i18n/th_v51.js).
import { input } from '../core/input.js';
import { emote, updateEmotes, EMOTE_KEYS } from './emotes.js';
import { convoFor } from '../data/camp_talk/index.js';   // camp talk: two-hero camp conversations

// ------------------------------------------------------------------ line pools (one hero per line)
/** Calm-moment openers. */
export const IDLE_LINES = {
  bram: ['Is it lunch yet? It feels like lunch.', 'I think my helmet is on backwards. Can somebody check?', 'Did everyone see my heroic pose back there?'],
  mira: ['Fun fact: most monsters are afraid of fire. I made that up, but it feels true.', 'If anyone needs me, I will be judging this dungeon architecture.', 'Note to self: write a book about all this. Chapter one: why did I come?'],
  fen: ['I bet I can run to that wall and back before you blink!', 'Is anyone else bored? I am SO bored. Let us find more monsters!', 'I counted my arrows. Then I counted them again. Still not enough!'],
  rosa: ['*yawn* Is it naptime? It feels like naptime.', 'Everyone drink some water, please. Heroes get thirsty too.', 'The light feels warm here... five minutes, then we go.'],
  yuki: ['Quiet. Finally.', 'Stop humming. You know who you are.', 'It is too warm in here.'],
  gus: ['Who wants to hear verse forty-two of my epic? Anyone? ANYONE?', 'This room has fantastic echo! LA LA LAAA!', 'I am writing a song about us. It needs a rhyme for "goblin".'],
  brakka: ['Brakka hungry. Who has snacks?', 'Brakka could carry everyone home. Brakka just saying.', 'Too quiet. Brakka want to smash something.'],
  sera: ['Darling, does this lighting flatter me? Be honest. Actually, do not.', 'I could set this whole room on fire. I am choosing not to. You are welcome.', 'Ugh, dust on my dress. Dungeons have no manners.'],
  garrick: ['Status report: all limbs attached. Carry on.', 'Keep your eyes on the shadows, recruits.', 'Powder dry, barrel clean. Good habits keep you alive.'],
  sora: ['Shh... can you hear the stars humming?', 'This place would look lovely under a full moon.', 'I wished on a star this morning. I think it led us here.'],
  thorgar: ['Anyone else smell gunpowder? No? Just me? Lovely.', 'This wall would look better with a hole in it.', 'Back home, a fight this small is called a warm-up.'],
  rei: ['Too quiet. Stay alert.', 'Someone is breathing loudly. It is Gus.', 'I counted the exits. Three. Good.'],
  milo: ['Anyone need a potion? Friends price! Ten percent off!', 'Pip found a shiny thing. Pip, that is a rock.', 'Business tip: always bring two of everything. And snacks.'],
  liubei: ['A short rest, friends. Strength returns to those who share it.', 'When this is over, I will cook for everyone. Simple food, warm hearts.', 'My brothers would have loved this company.'],
  guanyu: ['I counted the monsters. Not enough to trouble us.', 'A quiet moment. I will sharpen the Green Dragon.', 'Stroking my beard helps me think. It is a very long beard.'],
  zhangfei: ['Is there any sake left? Asking for a friend. The friend is me.', 'TOO QUIET! Monsters, come out and play!', 'My spear is bored. My spear wants exercise!'],
  zhaoyun: ['Shh. The young lord just fell asleep. Fight quietly, please.', 'I once rode through a hundred thousand soldiers. This room is cozy by comparison.'],
  zhugeliang: ['The wind is shifting. I can feel it in my fan.', 'A good strategist rests before the battle, not during it.'],
  machao: ['My father Ma Teng would have liked this place. Lots of room to ride.', 'A lion does not wait for the hunt. The hunt waits for the lion.'],
  pangtong: ['Nice room. Needs more fire. Everything needs more fire.', 'Kongming would have a plan by now. I have three. Two are about lunch.'],
  huangzhong: ['A fine room. Good lines of sight.', 'Stretch your legs, youngsters. I will stretch my bowstring.'],
  // V8 Explore heroes
  rook: ['This place would look better with a ship in it. Mine, ideally.', 'Anyone seen treasure? Asking as a professional.'],
  sylas: ['Be still. Listen. Even stone remembers the forest.', 'I have a joke. ...No. I have forgotten the ending.'],
  hrolf: ['This calls for a new verse! What rhymes with "dungeon"?', 'Who is hungry? I am hungry. I am always hungry.'],
  morgash: ['Morgash is bored. Morgash wants a worthy foe.', 'Does anyone have a sandwich? Morgash asks for Morgash.'],
  nive: ['Hold on, I need to write this room down. Ceiling: very ceiling-like.', 'Does anyone else feel a snowball nearby? No? Just me?'],
  nyx: ['This room needs more purple. Everything needs more purple.', 'My spirits say this place is haunted. They would know.'],
  coralie: ['So dry in here, darling. I could use a nice wave.', 'A fish told me a secret about this place. Bubble.'],
  celeste: ['Shall we walk in a neat line, everyone? Please?', 'Sir Glimmer reports no danger nearby. He is very brave for a firefly.'],
  briar: ['Bramble, stop sniffing the walls. ...Okay, sniff that one.', 'The moss here looks sad. I will cheer it up later.'],
  durgan: ['The king requires a short rest. And a chair. Mostly the chair.', 'Stairs ahead? The king will be carried. With dignity.'],
  rurik: ['This wall has rune marks! ...No, those are scratches. Still exciting!', 'I have named all my bullets. Gerda is feeling lucky today.'],
  hawke: ['Quiet. Too quiet. In the Ash War, quiet meant trouble.', 'Bolt, Rivet, scan the corners. ...Good drones.'],
  jinx: ['Want to see a magic trick? ...Too late, I already took your coin.', 'This place is too gloomy. Somebody juggle! Fine, I will.'],
  vesper: ['Smells like something undead. Or old socks.', 'Keep your garlic handy. Trust me.'],
  kit: ['Anyone drop a coin? No? Then it is mine.', 'This lock is begging to be picked. Rude to ignore it.'],
  hana: ['Shall we take a little tea break? I brought cups for everyone.', 'Please mind your step. Spilled tea is very sad.'],
  mei: ['Are we done here? Can we go? I am already bored!', 'I could cross this whole dungeon in ten minutes!'],
  zahra: ['This floor is perfect for dancing. Shall I? I shall!', 'Feel that rhythm? That is my heartbeat. And my bells.'],
  sumi: ['Quiet room. Good for writing.', 'Hold still, I am sketching the monsters.'],
  solenne: ['The sun sigils say this room is safe. For now.', 'Low tide here. Calm before the wave.'],
  invo: ['A quiet room. Good acoustics.', 'My orbs are humming. Something is near.'],
  brynn: ['Quiet room. I will keep my sword up anyway.', 'Left foot, right foot, sword up. Just like drills.'],
  nils: ['Brr. Even the dungeon is warmer than home.', 'Tofu, sniff. Monsters or snacks?'],
  oren: ['Shh. Something is breathing over there.', 'Quiet steps. Quiet prayers.'],
  aurel: ['My halo is tingling. Something is near.', 'Lucky day for exploring!'],
  corin: ['Another road, another story.', 'Keep walking. Something good is ahead.'],
  celine: ['Stay together. I can mend what I can reach.', 'The morning light is with us.'],
  swordman: ['Eyes open, blade ready.', 'Let us see what this road has.'],
  thief: ['Shiny things ahead. I can feel it.', 'Quiet feet, open eyes.'],
  magefire: ['Something smells burnt. Oh, it is me.', 'Keep close, I am the campfire.'],
  mageice: ['The air is cold here. I like it.', 'Quiet. Watch the ground.'],
  acograce: ['Everyone feeling all right? Good.', 'Stay together, I am right here.'],
  acoward: ['Listen. The bell keeps us safe.', 'Quiet steps. Ears open.'],
  archer: ['Quiet. I hear something in the trees.', 'Wind from the left. Good to know.'],
  merchant: ['Smells like treasure. Or lunch.', 'Stay close, I have snacks.'],
  barley: ['Kuri, sniff around. Anything tasty?', 'This room would grow great pumpkins.'],
  tobin: ['Hm. This room has terrible ventilation.', 'Let me oil the trigger. Just in case.'],
  ayame: ['Quiet. Good. I like quiet rooms.', 'Something smells like a trap. Or soup.'],
  raija: ['The air smells like rain. My favourite.', 'My orb is humming. Something is close.'],
  zenvoker: ['Quiet. The stars are listening.', 'Red orb, stop spinning. Nothing is here yet.'],
};
/** Replies to a calm-moment opener. */
export const TEASE_LINES = {
  bram: ['Ha! Good one! ...Wait, was that a joke?', 'Sounds smart. I agree with all of it.'],
  mira: ['That is statistically the worst idea today.', 'Fascinating. Please stop talking.'],
  fen: ['Ha ha! Race you after this!', 'Boring! Let us GO!'],
  rosa: ['Mm-hm... that is nice... *yawn*', 'Be gentle, everyone. We are friends.'],
  yuki: ['No.', 'Hm. Fine.'],
  gus: ['That is going in the song!', 'Oh, I can make a ballad out of THAT!'],
  brakka: ['Ha! Brakka laugh!', 'Brakka not understand. Brakka nod anyway.'],
  sera: ['Cute. Not as cute as me, but cute.', 'Darling, please. I am the main character here.'],
  garrick: ['Noted. Now eyes front.', 'Less chatter, more vigilance.'],
  sora: ['How poetic. The moon agrees.', 'Mm. That sounds like a constellation.'],
  thorgar: ['HA! Ye are funnier than ye look!', 'Bah! Needs more explosions.'],
  rei: ['...Hm.', 'Talk quieter.'],
  milo: ['I could sell that idea! Fifty-fifty?', 'Pip thinks so too! Probably!'],
  liubei: ['Ha ha! Your spirit lifts us all, friend.', 'Wise words. Let us remember them.'],
  guanyu: ['Patience. The next battle will come soon enough.', 'Hm. Wise, in its way.'],
  zhangfei: ['HA HA! I like you! Drink with me later!', 'Ha! Say that again, but LOUDER!'],
  zhaoyun: ['Careful. Adou is watching you, and he is a very strict judge.', 'You fight bravely. Now try it without tripping.'],
  zhugeliang: ['Your footwork is bold. A little planning would make it brilliant.', 'Charging first and thinking later? Zhang Fei would be proud.'],
  machao: ['Slow! A Xiliang foal runs faster than that.', 'You call that a charge? Watch a real one.'],
  pangtong: ['You fight like Kongming plays chess: slowly and smugly.', 'Bold move. Wrong, but bold.'],
  huangzhong: ['Too slow! My old horse turns faster than that.', 'Is that all? I have seen fiercer goats.'],
  // V8 Explore heroes
  rook: ['Ha! Bold words, matey!', 'I have heard better lies. I have TOLD better lies.'],
  sylas: ['A wise thought. I will consider it for a century.', 'Hm. Was that a joke? I will laugh later, to be safe.'],
  hrolf: ['HA! That goes in the saga!', 'SKOL to that, friend!'],
  morgash: ['Hmph. Morgash allows it.', 'Strong words. Prove them in a duel.'],
  nive: ['Ooh, can I quote you in my notes?', 'Interesting! Page three hundred, footnote two.'],
  nyx: ['How dramatic. I approve.', 'Please. My hat has told me spookier things.'],
  coralie: ['Oh, darling, you are a wave of fun!', 'Darling, the fish would love that one.'],
  celeste: ['How charming. Do stand up straight while saying it.', 'Mm. The queen would have laughed. Politely.'],
  briar: ['Hee hee! Bramble liked that one!', 'Aww, that is sweet! Like honey!'],
  durgan: ['The king finds this... acceptable.', 'Hmph! In my mountain, that would earn a medal.'],
  rurik: ['Ha! I should carve that on a shell!', 'Brilliant! Grandfather would never think of that!'],
  hawke: ['Hmph. Back in my day we just shot it.', 'Not bad, recruit. Not good either.'],
  jinx: ['Ha ha! I am stealing that joke!', 'Boo! ...Kidding! Ten out of ten!'],
  vesper: ['Hm. Noted.', 'Funny. I will laugh in daylight.'],
  kit: ['Smooth. I almost bought it.', 'Ha! Nice one. Can I sell it?'],
  hana: ['Oh my! How lovely!', 'Hee hee. That deserves a cup of tea.'],
  mei: ['Ha ha! Say it faster!', 'Yes yes yes! Next!'],
  zahra: ['Bravo, darling! Encore!', 'Ha! You have rhythm after all!'],
  sumi: ['Your handwriting is worse than your aim.', 'I have seen scarier typos.'],
  solenne: ['The tide is laughing at you.', 'Even the morning fog hits harder.'],
  invo: ['You sing off-key, monster.', 'Is that your battle cry? Needs practice.'],
  brynn: ['Is that your best? My drill sergeant hits harder!', 'Come on, then! I have been practising all week!'],
  nils: ['Batter up, monster!', 'My abacus counts how many hits you can take. Not many.'],
  oren: ['Hush. The mallet speaks now.', 'You will not hear me coming.'],
  aurel: ['Feeling lucky? I am!', 'The light is on my side today.'],
  corin: ['Out of my road!', 'I walked a long way to bonk you.'],
  celine: ['Please leave my friends alone.', 'I am gentle. My mace is not.'],
  swordman: ['Here I come!', 'Swing, step, guard!'],
  thief: ['Your purse or your life! ...Mostly your purse.', 'Two knives say hello.'],
  magefire: ['Fire in the hole!', 'Say hello to my little fireball.'],
  mageice: ['Freeze.', 'Hold still. It is easier that way.'],
  acograce: ['For the party!', 'Mace first, prayers after!'],
  acoward: ['The bell rings for you!', 'Hear this!'],
  archer: ['Target sighted!', 'Hold still, this will be quick.'],
  merchant: ['Special offer: one hammer, free!', 'Everything must go!'],
  barley: ['You look like a rotten turnip!', 'Kuri bites harder than you!'],
  tobin: ['Hold still! I am calibrating!', 'You are bigger than my practice targets. Thanks!'],
  ayame: ['Too slow. You are already poisoned.', 'Did you feel that? You will.'],
  raija: ['Bow before the crown! ...Or get zapped.', 'You call that a roar? Listen to my thunder!'],
  zenvoker: ['My red orb is unimpressed.', 'Even a falling star aims better.'],
};
/** Bragging after a kill streak. */
export const KILL_LINES = {
  bram: ['Did you see that?! I did that!', 'Bonk, bonk, BONK!'],
  mira: ['Toasted. All of them. As predicted.', 'And that is why we read the manual.'],
  fen: ['Too fast for you! Too fast for EVERYONE!', 'Three in a row! New record!'],
  rosa: ['Oh! Did I... do that? Sorry, monsters!', 'Light wins again.'],
  yuki: ['Frozen. Next.', 'Cold and efficient.'],
  gus: ['Encore! ENCORE!', 'A three-hit combo! That is a chorus!'],
  brakka: ['BRAKKA SMASH THEM ALL!', 'Ha! Too easy! Bring bigger ones!'],
  sera: ['Did you see that? Of course you did. Everyone was watching me.', 'Burned, darlings. Simply burned.'],
  garrick: ['Clean volley. Textbook.', 'Targets down. Next line!'],
  sora: ['They twinkled out. Like little stars.', 'A whole constellation of victories.'],
  thorgar: ['KA-BOOM! Did ye feel that one?', 'Ha! Me cannon is warming up now!'],
  rei: ['Clean.', 'They never saw me.'],
  milo: ['Three for the price of one!', 'That is what I call a bulk discount!'],
  liubei: ['Red and blue, as one! Who is next?', 'For the people! Stand fast, friends!'],
  guanyu: ['The Green Dragon does not miss.', 'Next. Who else wishes to test my blade?'],
  zhangfei: ['HAHA! Who is next?! Line up!', 'Did you SEE that?! Zhang Fei strikes again!'],
  zhaoyun: ['Through!', 'One more down. The road is clearing.'],
  zhugeliang: ['As foreseen.', 'One move, one less enemy.'],
  machao: ['For my father!', 'Ridden down!'],
  pangtong: ['Chained and done.', 'Burnt to a crisp. Sorry. Not sorry.'],
  huangzhong: ['One arrow, one foe!', 'Too old, they said. Hah!'],
  sumi: ['Full stop.', 'Erased!'],
  solenne: ['Washed away.', 'Sunset for you!'],
  invo: ['Amen.', 'Final note!'],
  brynn: ['Squire\'s honour!', 'One down! Next!'],
  nils: ['Out of the park!', 'That adds up!'],
  oren: ['Hush now.', 'Bonk. Amen.'],
  aurel: ['Lucky hit!', 'Critical blessing!'],
  corin: ['Safe travels.', 'Road cleared!'],
  celine: ['Rest now.', 'Sleep well, monster.'],
  swordman: ['Next!', 'Clean cut!'],
  thief: ['Too slow!', 'Snatched!'],
  magefire: ['Extinguished!', 'Well done. Very well done.'],
  mageice: ['Frozen solid.', 'Shattered.'],
  acograce: ['Rest now.', 'Down you go.'],
  acoward: ['Hush.', 'Silence.'],
  archer: ['Bullseye!', 'Clean shot!'],
  merchant: ['Sold!', 'Deal closed!'],
  barley: ['Harvested!', 'Into the compost!'],
  tobin: ['Bullseye!', 'Clean shot!'],
  ayame: ['Poisoned.', 'Sweet dreams.'],
  raija: ['Zap!', 'Struck down!'],
  zenvoker: ['Starfall.', 'Frozen out.'],
};
/** Praise (reply to a brag, a flag, a cleared room). */
export const CHEER_LINES = {
  bram: ['Wow! Teach me that!', 'Three cheers! Hip hip!'],
  mira: ['Acceptable. Very acceptable.', 'Not bad. I will note it in my book.'],
  fen: ['Whoa! Nice one!', 'Again, again!'],
  rosa: ['Wonderful! Be careful though!', 'Yay... that was lovely.'],
  yuki: ['Not bad.', '...Good.'],
  gus: ['BRAVO! Take a bow!', 'That deserves a drum solo!'],
  brakka: ['STRONG! Brakka proud!', 'Ha! Brakka like that!'],
  sera: ['Almost as stylish as me. Almost.', 'Fine, fine. Well done, darling.'],
  garrick: ['Well executed.', 'Outstanding work. Carry on.'],
  sora: ['You shine brighter than the moon!', 'The stars are applauding you.'],
  thorgar: ['HA! A fine bit of carnage!', 'Ye did good, beardless one!'],
  rei: ['Good.', 'Nice work.'],
  milo: ['Bravo! That is worth a Gold Token!', 'Pip is clapping! With wings!'],
  liubei: ['Splendid, friend! The people will sing of this.', 'Well fought! I am proud to stand with you.'],
  guanyu: ['Well struck. Honourable work.', 'A fine blow. I approve.'],
  zhangfei: ['WAHAHA! Great hit! Drinks on me!', 'That is how it is done! HA!'],
  zhaoyun: ['Well struck! The young lord would clap if he were awake.', 'A fine blow, friend!'],
  zhugeliang: ['Excellent! Exactly as I planned. Well, almost.', 'A fine stroke, my friend!'],
  machao: ['Ha! A strike worthy of Xiliang!', 'Well fought, comrade!'],
  pangtong: ['Ha! Even I could not have planned that better. Well, I could.', 'Lovely work, friend!'],
  huangzhong: ['Splendid! You fight almost as well as I did at your age!', 'Well done, youngster!'],
  sumi: ['Beautifully done. I will write that down.', 'A perfect stroke!'],
  solenne: ['You are shining!', 'Bright work, friend!'],
  invo: ['Bravo! Encore!', 'That deserves a hymn!'],
  brynn: ['Nice one! I am writing that move down!', 'That was knight-level! Teach me!'],
  nils: ['Nice hit! Ten points!', 'Great work! Tofu is clapping. Sort of.'],
  oren: ['Well struck. The light saw that.', 'Good hit. I will pray for the monster.'],
  aurel: ['What a hit! The light smiled on that one.', 'Lucky and skilled!'],
  corin: ['Nice one! That goes in my travel journal.', 'Great hit! The road agrees.'],
  celine: ['Well done! Are you hurt anywhere?', 'Lovely work. Stay safe.'],
  swordman: ['Nice one! Teach me that later.', 'Great hit! I am taking notes.'],
  thief: ['Nice! Almost as quick as me.', 'Clean work. I approve.'],
  magefire: ['Nice! That was hot.', 'Great hit! Sizzling.'],
  mageice: ['Nice. Very clean.', 'Good hit. Cool and calm.'],
  acograce: ['Wonderful! Keep it up!', 'Great hit! I am proud of you.'],
  acoward: ['Well done. Very clean.', 'Good. Keep calm.'],
  archer: ['Nice! Right on target.', 'Great hit! I saw that from here.'],
  merchant: ['Great hit! That one is on the house.', 'Nice work! Have a snack.'],
  barley: ['Nice! Have an apple!', 'Great swing! Kuri approves!'],
  tobin: ['Nice! Can I study that move?', 'Great hit! Precision!'],
  ayame: ['Clean cut. I approve.', 'Nice. Even I did not see that coming.'],
  raija: ['Splendid! The crown is impressed!', 'That was electric!'],
  zenvoker: ['Well struck. The stars saw it.', 'Brilliant, like a comet.'],
};
/** To a hurt / fallen teammate. */
export const HELP_LINES = {
  bram: ['Hang on! I am coming!', 'Get behind me! Shield up!'],
  mira: ['Stay back, you are hurt! That is an order. A scientific one.', 'Do not die, I need you for my research!'],
  fen: ['Hold on! I will be there in two seconds!', 'Run! Run to the light!'],
  rosa: ['Easy, easy... I will patch you up.', 'Stay with me, the light will heal you.'],
  yuki: ['Get back. Now.', 'Do not fall. I mean it.'],
  gus: ['Hang in there! I will play you a healing song!', 'No dying before the final verse!'],
  brakka: ['Brakka protect you! Get behind Brakka!', 'Nobody hurt Brakka friend!'],
  sera: ['Darling, you look terrible. Stay back!', 'Nobody touches my teammates but me!'],
  garrick: ['Fall back! I will cover you!', 'Man down! Covering fire!'],
  sora: ['Hold on... the stars are with you.', 'Breathe. The night is not over.'],
  thorgar: ['Hold on, lad! Help is on the way!', 'Oi! Get away from me mate!'],
  rei: ['Stay down. I will handle it.', 'Behind me. Now.'],
  milo: ['Hang on! I have a potion somewhere! Pip, where is the potion?!', 'Do not worry! Free healing! Just this once!'],
  liubei: ['Hold on, friend! Nobody is left behind!', 'Stand behind me! I will shield you!'],
  guanyu: ['Hold on. I am coming.', 'Stay behind my blade!'],
  zhangfei: ['HEY! Nobody touches my friends!', 'Hold on! I am coming, and I am ANGRY!'],
  zhaoyun: ['Hold on! I am riding to you!', 'Stay behind me! No one falls on my watch!'],
  zhugeliang: ['Hold your ground! The wind is coming!', 'Fall back to me! I have a plan!'],
  machao: ['Hold on! The cavalry is coming!', 'Stand fast! I will ride them down!'],
  pangtong: ['Hold on! The phoenix is coming!', 'Stay put! I will chain them before they reach you!'],
  huangzhong: ['Hold on! The old general is coming!', 'Stay down! My arrows will cover you!'],
  sumi: ['Hang on! I am writing you a way out!', 'Hold the line, I have a glyph ready!'],
  solenne: ['Hold on! Sunlight is coming!', 'Stay with me! The sun circle will mend you!'],
  invo: ['Hold on! I am singing you a shield!', 'Stay with me! The moon is on our side!'],
  brynn: ['Hold on! Squire coming through!', 'Stay behind me! I have got this!'],
  nils: ['Hold on! Warm hands are coming!', 'Tofu, guard them!'],
  oren: ['Hold on! A short prayer is coming!', 'Stay up! I am on my way!'],
  aurel: ['Hang on! I am bringing the light!', 'Do not fall! My halo needs you!'],
  corin: ['Hold on! I am coming down the road!', 'Shake it off! I am almost there!'],
  celine: ['I have you! Hold on!', 'Do not give up! I am here!'],
  swordman: ['Hold on! My sword is on the way!', 'Stay up! I will cover you!'],
  thief: ['Hang on! I am fast, I am coming!', 'Do not fall! I need someone to blame!'],
  magefire: ['Hold on! Warm help is coming!', 'Stay up! I will burn them off you!'],
  mageice: ['Hold on. Ice is coming.', 'Stay up. I will freeze them for you.'],
  acograce: ['Hold on! A mend is coming!', 'Stay up! I have you!'],
  acoward: ['Hold on. The ward is coming.', 'Stay up. I am ringing for you.'],
  archer: ['Hold on! Covering you!', 'Stay up! Arrows incoming!'],
  merchant: ['Hold on! Potion delivery!', 'Stay up! My pup is coming too!'],
  barley: ['Hold on! Fruit is coming!', 'Kuri, go help them!'],
  tobin: ['Hold on! Covering fire!', 'Stay down, my turret has you!'],
  ayame: ['Hold on! I am coming from the shadows!', 'Stay down, I will cover you!'],
  raija: ['Hold on! Lightning is on its way!', 'Stay behind my orb!'],
  zenvoker: ['Hold still! Ice will slow them down!', 'Back to me! I will call the starfire!'],
};
/** Said by a hero who was just lifted back up. */
export const THANKS_LINES = {
  bram: ['Thanks! I was just resting my eyes!', 'You saved me! I owe you a sandwich!'],
  mira: ['Thank you. I will mention you in my footnotes.', 'I was fine. But... thanks.'],
  fen: ['Thanks! Okay, back to running!', 'Woo! Second wind!'],
  rosa: ['Thank you... that was a very short nap.', 'Bless you, friend.'],
  yuki: ['...Thanks.', 'I owe you one. Do not mention it.'],
  gus: ['My hero! I will write you a verse!', 'Saved by a friend! That is a song title!'],
  brakka: ['Brakka thank you! Brakka owe big hug!', 'Brakka back! Brakka angry now!'],
  sera: ['Thank you, darling. Did my hair survive?', 'A grand return! Applause, please.'],
  garrick: ['Much obliged. Back in formation.', 'Thank you. Will not happen again.'],
  sora: ['Thank you... I saw the whole sky.', 'You pulled me back from the stars.'],
  thorgar: ['Thank ye! Next round is on me!', 'Bah! I was only resting me beard!'],
  rei: ['...Thanks.', 'I owe you.'],
  milo: ['Thank you! Revive service, five stars!', 'You saved me! Pip, give them a discount!'],
  liubei: ['Thank you, my friend. I will repay this kindness.', 'Your kindness lifts me. Together, again!'],
  guanyu: ['I owe you a debt. I always repay my debts.', 'Thank you. I will not forget this.'],
  zhangfei: ['HA! Thanks! I owe you a drink! Two drinks!', 'Back on my feet! Now they are in trouble!'],
  zhaoyun: ['Thank you. Adou and I both owe you one.', 'You came back for me. I will not forget it.'],
  zhugeliang: ['Thank you. Even a strategist needs a friend at his side.', 'You saved me. I will repay you with a better plan.'],
  machao: ['You have my thanks. Xiliang repays its debts.', 'Saved by a friend. My father would approve.'],
  pangtong: ['Thanks. I owe you one. Phoenix rules: I always pay back.', 'You pulled me out of the fire. Funny, usually I start it.'],
  huangzhong: ['My thanks. These old bones are grateful.', 'You saved an old man. I will repay you in arrows.'],
  sumi: ['Thank you. My chapter is not over yet.', 'I owe you a page.'],
  solenne: ['Thank you! You are my sunrise.', 'I knew the tide would turn.'],
  invo: ['Thank you. Let me sing you a thank-you song.', 'You saved my last verse.'],
  brynn: ['Thank you! I owe you a lunch. A big one.', 'You saved me! I will tell everyone at the barracks!'],
  nils: ['Thanks! Have a free blanket.', 'You saved me! Tofu says thank you too.'],
  oren: ['Thank you. I will pray for you twice.', 'You saved me. Quietly impressive.'],
  aurel: ['Thank you! You are my lucky charm.', 'Saved! The light sent you.'],
  corin: ['Thank you! I owe you a seashell.', 'You saved me. The road is kinder with friends.'],
  celine: ['Thank you. I will mend you twice as well.', 'You came for me. Thank you, truly.'],
  swordman: ['Thanks! I owe you one.', 'You saved me. I will return the favour.'],
  thief: ['Thanks! I will not pick your pocket. Today.', 'You saved me. I owe you one coin.'],
  magefire: ['Thanks! You saved my hat.', 'You saved me. I owe you a toasted marshmallow.'],
  mageice: ['Thank you. That was warm of you.', 'You saved me. I will remember.'],
  acograce: ['Thank you! I owe you a blessing.', 'You saved me. Let me heal you back.'],
  acoward: ['Thank you. I will ring for you too.', 'You saved me. I will remember.'],
  archer: ['Thanks! I owe you an arrow.', 'You saved me. Good eye.'],
  merchant: ['Thanks! Fifty percent off for you.', 'You saved me! Free drumstick.'],
  barley: ['Thanks! Free carrots for a week!', 'You saved me! Kuri says woof.'],
  tobin: ['Thanks! I owe you a free repair.', 'You saved me! I will name a gear after you.'],
  ayame: ['Thanks. I owe you one antidote.', 'You saved me. I will not forget it.'],
  raija: ['Thank you! You shall be knighted. Later.', 'You saved a princess! That is very heroic.'],
  zenvoker: ['Thank you. The stars owe you one.', 'My orbs thank you. All three.'],
};
/** A boss shows up. */
export const BOSS_LINES = {
  bram: ['That is a BIG one! I mean... I am not scared!', 'Everyone behind me! ...Maybe beside me.'],
  mira: ['Oh no. That is not in my book.', 'Big. Angry. Probably flammable.'],
  fen: ['Whoa, it is huge! Bet it is slow!', 'Big target! Easy to hit!'],
  rosa: ['Oh my... that one looks grumpy.', 'Everyone stay close to the light!'],
  yuki: ['Big. Fine. It will freeze too.', 'Finally. A challenge.'],
  gus: ['A BOSS! This calls for dramatic music!', 'The final verse begins!'],
  brakka: ['BIG ONE! Brakka like big ones!', 'Brakka smash biggest one!'],
  sera: ['How rude. It is bigger than my entrance.', 'Finally, an audience worthy of me.'],
  garrick: ['Large hostile ahead! Hold the line!', 'Steady, everyone. Aim true.'],
  sora: ['The stars warned me about this one.', 'Even the moon is hiding.'],
  thorgar: ['Now THAT is a target worth me powder!', 'Big beastie! Load the big shells!'],
  rei: ['Big target. Many weak spots.', 'It will fall like the others.'],
  milo: ['That thing looks expensive to fight!', 'Pip, hide in the bag! Now!'],
  liubei: ['Hold fast, friends! Together we are stronger than any tyrant!', 'A tyrant rises. Then we rise higher!'],
  guanyu: ['A worthy foe at last. Stand firm.', 'Big or small, it falls the same way.'],
  zhangfei: ['A BIG ONE! Finally, a real fight!', 'Ooh, that one is mine! Back off, everyone!'],
  zhaoyun: ['A big one. Hold tight, little lord.', 'I have faced whole armies. One giant is no wall.'],
  zhugeliang: ['A giant? Then we will out-think it.', 'Big enemies fall hardest. Watch its feet.'],
  machao: ['A big beast? Then it is a big target!', 'Even giants fall before a cavalry charge.'],
  pangtong: ['A big one! Bigger target for my chains.', 'Chain its legs, burn the rest. Simple plan.'],
  huangzhong: ['A big one! Even old eyes cannot miss that.', 'Bigger target, bigger arrow!'],
  sumi: ['A big one. I need a bigger brush.', 'That one deserves a whole scroll.'],
  solenne: ['A giant shadow! Then we bring a giant sun.', 'Stand in my light, everyone!'],
  invo: ['A giant! Then a giant star for it.', 'That one needs a whole meteor.'],
  brynn: ['That one is HUGE. Okay. Deep breath. Swords up!', 'A real monster! This is what squires train for!'],
  nils: ['That one is bigger than a snow troll!', 'Big target. Easy home run.'],
  oren: ['That one is big. Big ones fall loud.', 'Big target. I will hit it where it cannot see.'],
  aurel: ['That one is huge! Good thing I am lucky.', 'Big target, bigger luck!'],
  corin: ['That one is a mountain with legs!', 'Big one. We go around... no, we go through.'],
  celine: ['That one is very big. Stay behind me.', 'Big foe. Nobody falls today.'],
  swordman: ['That one is huge! Good, more to hit.', 'Big foe. Stay calm, swing true.'],
  thief: ['That one is huge. Huge ones have huge loot.', 'Big target. I will go for the back.'],
  magefire: ['That one is huge. More to burn.', 'Big target. Meteor time.'],
  mageice: ['That one is big. Big things freeze slowly.', 'Big target. Hold it, I will lock it in ice.'],
  acograce: ['That one is huge. Stay healthy, everyone.', 'Big foe. I will keep you all standing.'],
  acoward: ['That one is big. Stay inside the ward.', 'Big foe. Curses will not stick today.'],
  archer: ['That one is huge. Easy to hit.', 'Big target. Twin Prism time.'],
  merchant: ['That one is huge. Huge ones drop big coins.', 'Big customer! I mean monster!'],
  barley: ['That one is bigger than a prize pumpkin!', 'Big one! Kuri, stay behind me!'],
  tobin: ['That is a big target. I need a bigger bolt.', 'Ballista time!'],
  ayame: ['A big one. Big ones take longer to poison.', 'Every giant has a soft spot. I will find it.'],
  raija: ['A big one! A big storm for it, then.', 'Even giants fear thunder.'],
  zenvoker: ['A big one. Bigger target for the beam.', 'Freeze its feet first. Then we strike.'],
};
/** Reply to a boss line. */
export const BRAVE_LINES = {
  bram: ['We can do it! Probably!', 'Charge! ...After you!'],
  mira: ['Fine. Let us set it on fire.', 'I have a plan. It involves fire.'],
  fen: ['Let us GO!', 'I will run circles around it!'],
  rosa: ['I will keep you all standing!', 'The light is with us!'],
  yuki: ['Together, then.', 'Cold heads. Steady hands.'],
  gus: ['With a song in our hearts!', 'Every hero needs a big fight! This is ours!'],
  brakka: ['BRAKKA READY!', 'Brakka go first!'],
  sera: ['Let us give it a show!', 'Watch and learn, darlings.'],
  garrick: ['Form up! On my mark!', 'Ready. Aim. Fire!'],
  sora: ['We will shine brighter.', 'The stars fight with us tonight.'],
  thorgar: ['Aye! Blow it to bits!', 'Stand back and watch the fireworks!'],
  rei: ['Ready.', 'I will find the gap.'],
  milo: ['Fine! But I am charging extra for this!', 'Let us make it a bargain fight!'],
  liubei: ['Then we fight as one! For the people!', 'Shoulder to shoulder, friends!'],
  guanyu: ['Then let us show it our resolve.', 'Together, then. As brothers.'],
  zhangfei: ['HA! Let it come! I will roar it to pieces!', 'The bigger they are, the louder they fall!'],
  zhaoyun: ['Fear is just a road we have not ridden yet.', 'Stay close. My spear lights the way.'],
  zhugeliang: ['Fear is only a fog. The wind will clear it.', 'Stay calm. Calm minds win battles.'],
  machao: ['Fear? The lion of Xiliang does not know the word.', 'Ride with me. Fear cannot keep up.'],
  pangtong: ['Scared? Me too. Let us be scared and win anyway.', 'Fear is just a fire you have not lit yet.'],
  huangzhong: ['Afraid? At my age, fear is just another old friend.', 'Stand with me. Nothing scares an old general.'],
  sumi: ['Fear is just a blank page. Fill it.', 'Stay close. I will write the light back.'],
  solenne: ['Do not be afraid. The sun always comes back.', 'Stand in my circle. Nothing dark gets in.'],
  invo: ['Do not be afraid. Sing with me.', 'Darkness is just a pause between songs.'],
  brynn: ['Scared? A little. But my sword is not!', 'Stand with me. Squires never run!'],
  nils: ['Scared? Sit by the fire for a moment.', 'Up north the nights are darker. We will be fine.'],
  oren: ['Breathe. The dark is only quiet.', 'Stay close to the light. And to me.'],
  aurel: ['Scared? Stand by my halo. It glows.', 'The dark cannot hide from a little light.'],
  corin: ['Do not stop walking. Fear cannot keep up.', 'The dark is just a tunnel. Tunnels end.'],
  celine: ['Take my hand. Dawn always comes.', 'Breathe slowly. I am right here.'],
  swordman: ['Fear is just a slow sword. Be faster.', 'Back to back. We are fine.'],
  thief: ['Dark is my best friend. Stay close to me.', 'Shh. They cannot hit what they cannot see.'],
  magefire: ['Dark? I will light it up.', 'Stay by my fire. Nothing gets through.'],
  mageice: ['Breathe slowly. Fear melts.', 'The dark is cold. I am colder.'],
  acograce: ['Breathe. The light is with us.', 'Fear is heavy. Let me carry some.'],
  acoward: ['Breathe. Listen to the bell.', 'Fear is a curse too. I can wash it off.'],
  archer: ['Breathe out, then shoot. Fear goes with the breath.', 'Dark woods. I grew up in them.'],
  merchant: ['Scared? Have a snack. Snacks fix fear.', 'Dark is bad for business. Let us hurry.'],
  barley: ['Scared? Eat an apple. It helps.', 'Kuri is not afraid, so I am not either!'],
  tobin: ['Scared? Me? I am just checking my gears.', 'Stay behind the turret. It never blinks.'],
  ayame: ['Fear is just a shadow. I live in shadows.', 'Breathe slow. Strike fast.'],
  raija: ['Afraid? The storm is on our side.', 'Stay close. I will light the way.'],
  zenvoker: ['Stay near my orbs. They make their own light.', 'No stars? I will bring them down.'],
};
/** A teammate cheers a captured flag. */
export const FLAG_LINES = {
  bram: ['Our flag! It is so shiny!', 'Flag up! I am basically a hero now!'],
  mira: ['Light restored. Logic prevails.', 'Flag secured. Efficient work.'],
  fen: ['Flag up! Next one! Go go go!', 'Yes! Light! Now RUN!'],
  rosa: ['Ahh, the light feels so warm...', 'Bless this flag!'],
  yuki: ['Flag up. Good.', 'Light. Fine.'],
  gus: ['A flag! That deserves a fanfare!', 'TA-DAAA! Flag song!'],
  brakka: ['FLAG! Brakka love flag!', 'Light! Brakka see everything!'],
  sera: ['Lovely light. Now everyone can see me.', 'Finally, decent lighting.'],
  garrick: ['Position held. Well done.', 'Flag secured. Hold this ground.'],
  sora: ['It glows like a little star.', 'A new star for our sky.'],
  thorgar: ['Aye! That is a proper banner!', 'Flag up! Drinks later!'],
  rei: ['Good. Light.', 'Flag held.'],
  milo: ['Flag acquired! Excellent investment!', 'Light is free today! Enjoy!'],
  liubei: ['Raise it high! Let every village see it!', 'Light for all! Well done, friends!'],
  guanyu: ['The flag stands. Good.', 'Well held, friends.'],
  zhangfei: ['FLAG! HAHA! Let us celebrate! With sake!', 'Look at it shine! Like my spear!'],
  zhaoyun: ['The flag stands. The people can sleep tonight.', 'Light for everyone! Even the little ones.'],
  zhugeliang: ['The flag stands. Every plan needs a banner.', 'Well held! Now the enemy must come to us.'],
  machao: ['The flag flies! Like the banners over Xiliang!', 'Hold the banner! No one takes it while I ride.'],
  pangtong: ['The flag stands! Straighter than my hair.', 'Good! Now chain anyone who comes near it.'],
  huangzhong: ['The flag stands! Like this old general.', 'Guard it well! I will shoot whoever comes near.'],
  sumi: ['The flag is up. I will note it in the margin.', 'Guard it! I am writing wards around it.'],
  solenne: ['The flag catches the light!', 'Keep it shining, everyone!'],
  invo: ['The flag is up! A hymn for the flag!', 'Hold it! I will keep the chorus going!'],
  brynn: ['Flag up! Squad, hold the line!', 'I will guard it like my own feather!'],
  nils: ['Flag up! Warm and bright!', 'Tofu will guard it. He is very serious.'],
  oren: ['Flag up. Softly, softly.', 'The light holds the flag. I hold the mallet.'],
  aurel: ['Flag up! Shine, shine!', 'The light likes this flag.'],
  corin: ['Flag up! A waypoint for everyone!', 'Good. Now nobody gets lost.'],
  celine: ['Flag up. Like a sunrise.', 'Thank you, everyone. Let us guard it.'],
  swordman: ['Flag up! Guard it!', 'Good. Now we hold the line.'],
  thief: ['Flag up! Borrowed it. Permanently.', 'Got it. Nobody saw a thing.'],
  magefire: ['Flag up! Burning bright!', 'Good. Now nobody touch it, it is hot.'],
  mageice: ['Flag up. Clear as ice.', 'Good. Guard it.'],
  acograce: ['Flag up! Blessed and bright!', 'Good. Now we march!'],
  acoward: ['Flag up. Ring, ring.', 'Good. I will guard it.'],
  archer: ['Flag up! I will guard it from here.', 'Good. Nobody gets close.'],
  merchant: ['Flag up! Shop is open!', 'Good. Nobody steals from this shop.'],
  barley: ['Flag up! Like a scarecrow, but braver!', 'Kuri will guard it. Good boy!'],
  tobin: ['Flag secured! Bolted down tight!', 'Nobody gets near it. My turret is watching.'],
  ayame: ['Flag up. I will watch it from the shadows.', 'Nobody touches it. I mean it.'],
  raija: ['The flag stands! By royal decree!', 'I will guard it with thunder!'],
  zenvoker: ['The flag stands under the Starveil.', 'Guard it! I can see the whole field from here.'],
};
/** The room is cleared. */
export const CLEAR_LINES = {
  bram: ['We won! I was amazing! You were also there!', 'Victory! Time for beans!'],
  mira: ['Room cleared. Exactly as calculated.', 'That went well. Nobody tell me otherwise.'],
  fen: ['Done already? Next room! Next room!', 'Too easy! Where is the next one?'],
  rosa: ['We did it... now a little nap?', 'Everyone okay? Good... good.'],
  yuki: ['Done.', 'Next.'],
  gus: ['VICTORY! Everybody sing!', 'And the crowd goes wild!'],
  brakka: ['BRAKKA WIN! Brakka hungry now.', 'All smashed! Good fight!'],
  sera: ['Another flawless performance.', 'Applause, darlings. You may clap now.'],
  garrick: ['Area secure. Good work, team.', 'Mission complete. Rest, then march.'],
  sora: ['The night is a little brighter now.', 'Peace returns, like a quiet moon.'],
  thorgar: ['HA! Not a monster left standing!', 'Good work! Somebody pass the ale!'],
  rei: ['Clear.', 'Done. Moving on.'],
  milo: ['Victory! And loot! Mostly loot!', 'Profit! I mean... we won!'],
  liubei: ['Well done, everyone! Rest, then onward together.', 'Another village is safe tonight. Thank you, friends.'],
  guanyu: ['The field is ours. Rest a moment.', 'Victory. Clean and honourable.'],
  zhangfei: ['All gone?! Already? I was just warming up!', 'HA! Easy! Who wants a drink?'],
  zhaoyun: ['All clear. Adou slept through the whole thing.', 'The road is open. We ride on.'],
  zhugeliang: ['Victory, as the stars foretold.', 'A clean battle. Now, some tea.'],
  machao: ['The field is ours! Rest the horses.', 'Victory! Father, did you see?'],
  pangtong: ['Victory! Kongming owes me tea.', 'Done. The phoenix takes a nap now.'],
  huangzhong: ['Victory! Just like Mount Dingjun.', 'Done! Now, where is my tea?'],
  sumi: ['Chapter finished. Next page!', 'Clean work. Not a single blot.'],
  solenne: ['Clear skies! Well done!', 'The tide is out and the sun is up!'],
  invo: ['Victory! Everyone, sing!', 'What a beautiful finale!'],
  brynn: ['Room clear! Squad, well done!', 'Did you see that? I did not trip once!'],
  nils: ['All clear! Time for hot cocoa.', 'Good trade today. Everyone is still here.'],
  oren: ['All clear. Peace and quiet at last.', 'Well done, everyone. A short prayer of thanks.'],
  aurel: ['We won! Was that luck or skill? Both!', 'All clear! A hymn for everyone!'],
  corin: ['We made it! Time to rest our feet.', 'All clear. The road goes on tomorrow.'],
  celine: ['Everyone is safe. Thank the dawn.', 'All clear. Let me check your bruises.'],
  swordman: ['We won! My first real victory!', 'All clear. Training paid off.'],
  thief: ['We won! Loot time!', 'All clear. Check your pockets... just kidding.'],
  magefire: ['We won! Bonfire tonight!', 'All clear. Only ashes left.'],
  mageice: ['We won. Calmly.', 'All clear. Time for iced tea.'],
  acograce: ['We won! Nobody left behind!', 'All clear. Let me check your scrapes.'],
  acoward: ['We won. Everyone safe.', 'All clear. The bell can rest.'],
  archer: ['We won! Not a single arrow wasted.', 'All clear. Time to collect my arrows.'],
  merchant: ['We won! Coins for everyone!', 'All clear. Time to count the profits.'],
  barley: ['All clear! Snack time!', 'A good harvest today!'],
  tobin: ['All clear! Not one bolt wasted.', 'Done! Time to pick up my bolts.'],
  ayame: ['Clear. Nobody even saw us.', 'Done. Time to clean my kunai.'],
  raija: ['All clear! The storm rests.', 'A royal victory!'],
  zenvoker: ['Clear skies. Every star in place.', 'Well done. The veil is calm again.'],
};
/** Scripted pairs: [heroA, heroB, A says, B replies, A again (optional)]. */
export const DUO_LINES = [
  ['zhaoyun', 'liubei', 'My lord, the young master is safe. As always.', 'Zilong, you have saved my son twice. I owe you everything.', 'You owe me nothing, my lord. Only a quiet night.'],
  ['zhangfei', 'zhaoyun', 'Zilong! Is it true you rode through a whole army? ALONE?', 'Not alone. I had Adou.', 'HAHA! The baby counts as an army? Then I want one too!'],
  ['guanyu', 'zhaoyun', 'Zilong. Your spear work is clean. No wasted motion.', 'High praise from the Green Dragon. Thank you, General Guan.', 'Keep it so.'],
  ['zhugeliang', 'liubei', 'My lord, you came to my cottage three times. I still owe you for the walk.', 'Kongming, your counsel is worth a hundred walks.', 'Then I will keep counting, my lord.'],
  ['zhangfei', 'zhugeliang', 'Hey, fan boy! Can your feathers stop an army?', 'They stopped yours at the training field, General Zhang.', 'HAHA! ...Wait. That was you?'],
  ['machao', 'zhaoyun', 'Zilong! A race, horse against horse. Right now!', 'Only if Adou can sit on your saddle. He likes fast horses.', 'Ha! Then the young lord is the judge!'],
  ['machao', 'liubei', 'My lord, I came to you with nothing but my spear.', 'You came with your courage, Mengqi. That is worth an army.', 'Then my spear and my courage are yours.'],
  ['pangtong', 'zhugeliang', 'Kongming! Your wind or my embers: which one wins the sky?', 'The sky is not a contest, Shiyuan.', 'Says the man who calls the east wind every chance he gets.'],
  ['liubei', 'pangtong', 'Shiyuan, your hair... did you sleep in a haystack?', 'I did, my lord. It was a very strategic haystack.', 'Then I trust the haystack.'],
  ['zhangfei', 'machao', 'Hey, Ma Chao! We fought a whole day at Jiameng and nobody won!', 'Because you kept stopping to drink, General Zhang.', 'HA! And you kept stopping to change horses!'],
  ['huangzhong', 'guanyu', 'Yunchang! Remember Changsha? You spared me, and I spared you.', 'I remember, old general. Your arrow took only the tassel of my helmet.', 'I could have taken more. I chose not to. Hah!'],
  ['huangzhong', 'zhaoyun', 'Zilong! Five Tigers, and I am the oldest tiger.', 'And the one with the sharpest eyes, General Huang.', 'Flattery! ...Keep going.'],
  ['bram', 'brakka', 'Brakka, arm wrestle later?', 'Brakka win. Brakka always win.', 'Best of three, then!'],
  ['brakka', 'bram', 'Small helmet man brave!', 'It is a soup pot! A very brave soup pot!'],
  ['mira', 'sera', 'Your fire is all sparkle and no science.', 'Darling, sparkle IS the science.', 'I hate that you are a little bit right.'],
  ['sera', 'mira', 'Mira, your glasses are fogging up again.', 'That is called concentration. Look it up.'],
  ['fen', 'rei', 'Sakura! Race you!', '...No.', 'Too slow! I win!'],
  ['rei', 'fen', 'Your footsteps are loud.', 'Because I am FAST!'],
  ['gus', 'yuki', 'Yuki! Sing along with me!', 'Never.', 'That is a maybe!'],
  ['yuki', 'gus', 'Gus. Volume.', 'This IS my quiet voice!'],
  ['rosa', 'sora', 'Sora, do the stars ever sleep?', 'Only when you do, Rosa.', 'Then they sleep a lot...'],
  ['sora', 'rosa', 'Rosa, you are glowing.', 'That is just my lantern... or a fever.'],
  ['thorgar', 'garrick', 'That musket is cute. Want to see a real gun?', 'Precision beats size, dwarf.', 'Not when the size is THIS big!'],
  ['garrick', 'thorgar', 'Your powder is too loose, Thorgar.', 'Loose powder, big boom! It is called style!'],
  ['milo', 'thorgar', 'Thorgar, I can sell you more powder. Bulk price!', 'Now THAT is a merchant I like!'],
  ['milo', 'mira', 'Mira! Rare books, half price!', 'They are stolen, are they not?', 'Rescued! They are rescued!'],
  ['rei', 'milo', 'Your bird is watching me.', 'Pip likes you! That is good! Mostly!'],
  ['brakka', 'thorgar', 'Small beard man! Brakka carry you?', 'Touch me and I light me fuse!'],
  ['yuki', 'sera', 'Your fire is melting my ice.', 'Your ice is ruining my entrance.'],
  ['sora', 'yuki', 'Yuki, your frost looks like a sky full of stars.', '...Thank you. Do not tell anyone.'],
  ['liubei', 'bram', 'Bram, your courage reminds me of my brother Zhang Fei.', 'Was he also a very brave soup pot?', 'Ha ha! In his own way, yes!'],
  ['liubei', 'brakka', 'Brakka, you have the heart of a great general.', 'Brakka also have big stomach!'],
  ['bram', 'liubei', 'Liu Bei, why two swords?', 'One to protect my friends, one to protect the people.', 'I only have one. I will protect myself, then.'],
  ['fen', 'liubei', 'Liu Bei! Race you to the next room!', 'A lord never runs... but I may walk briskly.'],
  ['liubei', 'rei', 'You fight alone too often, Sakura. You are one of us.', '...I know. Thank you.'],
  ['milo', 'liubei', 'Liu Bei! Straw sandals! Hand-made! Want some?', 'Ha! I used to weave those myself. Good craft!', 'A fellow merchant! Friends price!'],
  ['liubei', 'garrick', 'Discipline and kindness, Garrick. An army needs both.', 'Agreed, my lord. Mostly discipline.'],
  ['sera', 'liubei', 'Liu Bei, darling, red and blue? Bold fashion.', 'The red is courage, the blue is calm. And yes... bold.'],
  ['gus', 'liubei', 'Liu Bei! A ballad about your oath?', 'Only if everyone gets a verse.', 'EVERYONE GETS A VERSE!'],
  ['liubei', 'sora', 'Sora, the peach trees bloomed under stars like these.', 'Then the stars remember your oath.'],
  ['liubei', 'thorgar', 'Thorgar, my brother Guan Yu had a beard to rival yours.', 'Rival?! Bring him here and we will measure!'],
  // V7 Peach Garden brothers (Liu Bei / Guan Yu / Zhang Fei) + friends
  ['liubei', 'guanyu', 'Second brother, your beard grows longer every day.', 'A general needs something to hide his smile behind, elder brother.'],
  ['liubei', 'zhangfei', 'Third brother, how many gourds is that today?', 'Only one, elder brother! ...One more than the last one.', 'Third brother...'],
  ['guanyu', 'zhangfei', 'Third brother. Lower your voice.', 'I AM NOT SHOUTING! ...This is my whisper!', 'Heaven help us.'],
  ['zhangfei', 'guanyu', 'Second brother! A contest! Most monsters wins!', 'Very well. I am already ahead by four.', 'WHAT?! When?!'],
  ['zhangfei', 'liubei', 'Elder brother! Remember the peach garden? We feasted for three days!', 'I remember. You ate for three days.', 'Ha ha! Those were good peaches!'],
  ['guanyu', 'liubei', 'Elder brother, wherever you go, my blade follows.', 'And my heart follows the two of you.'],
  ['zhangfei', 'brakka', 'Brakka! Arm wrestle! Loser buys the sake!', 'Brakka win! Brakka not drink! Brakka eat!', 'Then I win the sake AND the food!'],
  ['guanyu', 'thorgar', 'Thorgar. I hear you wished to compare beards.', 'Hmph. ...Fine. Yours is longer. Mine has more braids!'],
  ['milo', 'zhangfei', 'Zhang Fei! Premium sake! Very rare! Friends price!', 'HAHA! Give me three!', 'Pip, write that down!'],
  ['gus', 'zhangfei', 'Zhang Fei! Sing with me!', 'HAHA! LAAAA!', '...Okay, maybe a little quieter.'],
  // V9 camp banter: Peach Garden brothers, sharpshooters, sea talk, pranks, feasts, dwarves and the V8 heroes
  ['zhangfei', 'liubei', 'Elder brother! Let us swear the oath again! With a bigger feast!', 'The oath needs no repeating. ...But the feast can be arranged.', 'HAHA! THREE DAYS!'],
  ['guanyu', 'zhangfei', 'Third brother. In this book, try to behave.', 'Behave?! I am the best part of every book!', 'That is what worries me.'],
  ['liubei', 'guanyu', 'Second brother, Morgash asked me which of us three is the strongest.', 'And what did you answer, elder brother?', 'Whoever ate most recently. He wrote it down.'],
  ['garrick', 'hawke', 'Harok. Thirty paces, the training dummy, one shot each.', 'Thirty? I hit that dummy from the Market. Yesterday.', 'Then I demand a witness.'],
  ['hawke', 'garrick', 'Your stance is good, recruit. Too stiff, but good.', 'I am not a recruit. I am a decorated musketeer.', 'Decorated? I have medals older than you.'],
  ['rook', 'coralie', 'Mary! Tell the sea that Captain Rook says hello!', 'Darling, the sea says you still owe it a boat.', 'The Salty Biscuit is NOT sunk! ...She is resting.'],
  ['coralie', 'rook', 'Rook, darling, which seas have you sailed?', 'The Seven Puddles! The most dangerous waters in Arcadus!', 'Darling. Those are puddles.'],
  ['jinx', 'durgan', 'Your Majesty! A gift! A royal cushion, just for you!', 'At last, someone who respects the crown. The king shall sit.', '...PFFFT! Hee hee! Long live the king!'],
  ['jinx', 'garrick', 'Garrick, your musket is loaded with confetti now. Surprise!', 'You WHAT?', 'Hee hee! Now every shot is a celebration!'],
  ['sylas', 'jinx', 'Alex. I have prepared a joke. A tree walks into a library.', '...And?', 'That is the joke. It was a very surprising tree.'],
  ['jinx', 'kit', 'Kitty! I heard Neko caught you at her stall last night.', 'She did not catch me. She invited me in. Then she sold me a hat.', 'Hee hee! The thief got robbed!'],
  ['brakka', 'hrolf', 'Hrolf! Feast tonight! Brakka bring boar!', 'And I bring mead! And a saga! Forty-two verses!', 'Brakka bring... earplugs.'],
  ['hrolf', 'brakka', 'Brakka, my friend! Orc to orc, who eats more?', 'Brakka. Always Brakka.', 'Then it is decided! We need a bigger boar!'],
  ['durgan', 'thorgar', 'Thorgar. You did not bow to your king.', 'Ye are not my king. Me king is the cannon.', 'Insolence! ...But a fine cannon.'],
  ['rurik', 'thorgar', 'Thorgar! I carved a rune that makes cannonballs whistle!', 'Whistle? Can it make them LOUDER?', 'Then I will carve a second rune!'],
  ['kit', 'milo', 'Milo, buddy, your coin pouch looks heavy. Want help carrying it?', 'Pip, guard the pouch!', 'Ow! Your bird bites!'],
  ['hana', 'morgash', 'Morgash, I made you a sandwich. With the crusts cut off.', '...Morgash will remember this kindness forever.'],
  ['mei', 'fen', 'Fen! Race you to Margaret\'s map table and back!', 'You are ON! GO!', 'Ha! A tie! ...Again!'],
  ['nive', 'yuki', 'Yuki! May I measure your frost? Just one tiny icicle?', 'No.', 'I will write that down as "maybe".'],
  ['nyx', 'sera', 'Lisa, your flames are orange. How... traditional.', 'Darling, your purple scares the villagers.', 'Exactly. Iconic.'],
  ['celeste', 'gus', 'Gus, that last note was flat.', 'Flat? It was BOLD!', 'It was both. Please tune your lute before the fireflies leave.'],
  ['briar', 'sylas', 'Sylas, Bramble wants to sit on you again.', 'I am a guardian of three hundred years. I will not be sat on.', '...He is already sitting on you.'],
  ['mira', 'nive', 'Nova, do you take notes on everything?', 'Everything! For example: Mira, slightly grumpy, excellent glasses.', 'I will allow that footnote.'],
  ['vesper', 'rei', 'Sakura. Quiet night.', '...Yes. Good.', '...Good talk.'],
  ['zahra', 'gus', 'Gus! Play something fast! The fire wants to dance!', 'One fast song, coming up! LA-LA-LA-LAAA!', 'Faster, darling! FASTER!'],
  ['liubei', 'rook', 'Rook, a pirate who keeps his word is rarer than treasure.', 'Then I am VERY rare, my lord!', 'Ha ha! Then guard your word like gold.'],
  ['bram', 'morgash', 'Morgash! I challenge you to a duel! ...After lunch.', 'Morgash accepts. Morgash also wants lunch.', 'Then lunch first! Everyone wins!'],
  ['rosa', 'hana', 'Hana, your tea makes me so sleepy...', 'That is the chamomile. Shall I bring a blanket too?', 'Yes please... zzz...'],
  ['rook', 'kit', 'Kitty, Margaret\'s map shows a treasure on the coast. Partners?', 'Partners. I get sixty percent.', 'Sixty?! ...Fine. You are good.'],
  ['sumi', 'solenne', 'Solenne, your sun sigil is upside down again.', 'It is a sunset sigil, Sumi. On purpose.', '...I am writing that down. As a mistake.'],
  ['solenne', 'sumi', 'Sumi! You spilled ink on my book again!', 'It is not a spill. It is a footnote.', 'A footnote shaped like a lake?'],
  ['invo', 'zenvoker', 'Zenvoker, your purple orb is humming my song again.', 'It does that. It likes you more than it likes me.', 'Then it has excellent taste.'],
  ['zenvoker', 'invo', 'Invo, the meteor rolled through my ice field again.', 'The ice made it roll faster! That was teamwork!', '...I suppose it was. Do it again.'],
  ['sumi', 'invo', 'Invo, I wrote down the words of your moon hymn.', 'You did? Then sing it with me!', 'I write. I do not sing. ...Fine. Once.'],
  ['brynn', 'bram', 'Sir Bram! You are a squire too? Let us train together!', 'Me? Sure! I am very good at standing in front of things.', 'Then I will stand right next to you!'],
  ['liubei', 'brynn', 'Young Brynn, you fight with a big heart.', 'Thank you, my lord! I am working on the big sword part.', 'The heart matters more. The sword will follow.'],
  ['raija', 'zhugeliang', 'Sir Zhuge, you call the east wind. I call the lightning. Shall we make a storm together?', 'A fine plan, little princess. But please do not hit my fan.', 'No promises!'],
  ['brynn', 'raija', 'Princess Raija! Do you need a squire?', 'A squire? Yes! Can you carry my umbrella? It is for the thunder.', 'Squire Brynn, umbrella duty! Yes, Princess!'],
  ['ayame', 'rei', 'Sakura. You strike twice, I strike once and wait.', 'Waiting is slow.', 'Poison is patient. So am I.'],
  ['jinx', 'ayame', 'Ayame! My poison cards and your kunai, a perfect trick!', 'Your cards are loud. My poison is quiet.', 'Loud AND quiet? That is a great show!'],
  ['tobin', 'fen', 'Fen! Bet my crossbow can outshoot your bow.', 'Bows do not need oil, Tobin.', 'Bows also do not have a turret. Checkmate.'],
  ['huangzhong', 'tobin', 'Boy! What is that contraption?', 'A crossbow, General! Want to try it?', 'Hmph. ...Show me how the gears work.'],
  ['barley', 'milo', 'Milo! Want to sell my apples at your stall?', 'Only if Kuri stops eating my samples.', 'Kuri, did you hear that? ...He did not.'],
  ['brynn', 'barley', 'Barley! Can Kuri join the squire drills?', 'He can, but he will only do the running part.', 'Then he is already better than me at it!'],
  ['nils', 'barley', 'Barley! Trade you a lantern for a basket of apples?', 'Deal! But Kuri gets to sniff Tofu first.', 'Tofu says that is acceptable.'],
  ['yuki', 'nils', 'Nils, your bear cub keeps following me.', 'He likes the cold around you. Very cosy for him.', 'Cosy is not a word people use about me. ...Fine. He can stay.'],
  ['oren', 'rosa', 'Rosa, your prayers are so loud.', 'And yours are so quiet nobody hears them!', 'The light hears them. That is enough.'],
  ['rei', 'oren', 'Oren, where did you learn to vanish like that?', 'In the monastery. Morning prayers start very early.', '...So you were hiding from chores.'],
  ['aurel', 'oren', 'Oren! Want to read hymns together tonight?', 'Quietly?', '...I will try to sing quietly.'],
  ['sora', 'aurel', 'Aurel, is that halo real?', 'As real as your stars!', 'Then it is very real. I like it.'],
  ['corin', 'celine', 'Celine, my feet hurt from walking.', 'Sit. Let me see. ...You walked here barefoot?', 'The boots were heavy.'],
  ['fen', 'corin', 'Corin, how many roads have you walked?', 'All of them in this book. Twice.', 'Then you can lead the way next time.'],
  ['celine', 'rosa', 'Rosa, do you ever run out of bandages?', 'Never. I hide spares in my hat.', '...May I borrow your hat?'],
  ['bram', 'celine', 'Celine, you heal faster than I can get hurt.', 'Then please get hurt less, Bram.', '...Fair.'],
  ['swordman', 'bram', 'Sir Bram! How do I get as strong as you?', 'Swing ten thousand times. Then swing again.', '...I will start right after lunch.'],
  ['brynn', 'swordman', 'You hold your sword like I did on my first day.', 'Is that good or bad?', 'Both. Keep practising.'],
  ['thief', 'swordman', 'Hey Swordman, nice sword. Can I hold it?', 'No.', 'Fine. I already held it while you slept.'],
  ['ayame', 'thief', 'Your footsteps are loud for a thief.', 'I was letting you hear them. On purpose.', '...Of course you were.'],
  ['magefire', 'mageice', 'Want to see my new fireball?', 'Only if you stand three steps away from me.', '...Four. I will stand four.'],
  ['mira', 'magefire', 'You hold your staff like I did as an apprentice.', 'Is that good?', 'It means you will burn a lot of hats.'],
  ['mageice', 'yuki', 'Your ice is very pretty.', 'Yours is very sharp.', '...Thank you. I think.'],
  ['magefire', 'mageice', 'Can you cool my staff? It is smoking again.', 'Hold it out.', '...Now it is frozen to my hand.'],
  ['acograce', 'acoward', 'Your bell is so loud!', 'That is the point. Your mace is so shiny!', '...That is also the point.'],
  ['rosa', 'acograce', 'You mend one at a time? That is careful.', 'One heal, done right.', 'I like you already.'],
  ['acoward', 'corin', 'You cleanse with a wave, I cleanse with a bell.', 'Then we are a band.', '...A very quiet band.'],
  ['celine', 'acoward', 'Your ward is lovely.', 'Your sanctuary has wings. Mine only has a bell.', 'A bell is enough.'],
  ['archer', 'fen', 'Fen! How do you shoot so fast?', 'Practice. And not thinking too much.', '...I think too much.'],
  ['tobin', 'archer', 'Want a scope for your bow? I can build one.', 'My eyes are my scope.', 'Your eyes do not have a zoom button.'],
  ['merchant', 'barley', 'Barley! Want to trade drumsticks for apples?', 'Only if your chihuahua stops barking at Kuri.', 'Lucky says no deal.'],
  ['nils', 'merchant', 'Your dog is so small. Tofu could carry it.', 'Do not tell Cola that. She thinks she is a bear.', '...She is very brave.'],
  ['zhugeliang', 'sumi', 'Your brush moves like a battle plan, young elf.', 'And your fan moves like a poem, Master Kongming.', 'Then let us write a victory together.'],
];
/** CPU allies answering a player's emote with a line (keyed by the player's emote). */
export const REACT_LINES = {
  laugh: ['Ha ha ha!', 'Hee hee! Good one!'],
  heart: ['Aww! You too!', 'Right back at you, friend!'],
  thumbs: ['Nice!', 'You got it!'],
  joy: ['Woo-hoo!', 'Yay! Let us go!'],
  angry: ['Whoa, easy there!', 'Calm down, calm down!'],
  cry: ['There, there. We are here.', 'Chin up, friend!'],
  surprised: ['What?! Where?!', 'Huh?! What happened?!'],
  cool: ['Looking sharp!', 'So cool...'],
};
/** Emote answers to a player's emote. */
const REPLY_EMO = {
  laugh: ['laugh', 'joy', 'happy'], heart: ['heart', 'love', 'happy'], thumbs: ['thumbs', 'cool', 'joy'], joy: ['joy', 'music', 'happy'],
  angry: ['sweat', 'surprised', 'angry'], cry: ['heart', 'sweat', 'cry'], surprised: ['question', 'exclaim', 'surprised'], cool: ['cool', 'thumbs', 'fire'],
};
/** Each hero's favourite emotes (personality flavour for openers / idle moments). */
export const HERO_EMO = {
  bram: ['joy', 'thumbs', 'sweat', 'happy'], mira: ['question', 'sweat', 'cool'], fen: ['joy', 'laugh', 'fire'], rosa: ['sleepy', 'heart', 'happy'],
  yuki: ['cool', 'sleepy', 'angry'], gus: ['music', 'laugh', 'joy'], brakka: ['angry', 'fire', 'laugh', 'love'], sera: ['love', 'cool', 'heart'],
  garrick: ['thumbs', 'exclaim', 'cool'], sora: ['music', 'happy', 'sleepy', 'love'], thorgar: ['fire', 'laugh', 'angry'], rei: ['cool', 'question'],
  milo: ['happy', 'joy', 'sweat', 'music'], liubei: ['heart', 'happy', 'thumbs', 'love'],
  guanyu: ['cool', 'thumbs', 'heart'], zhangfei: ['laugh', 'fire', 'angry', 'joy'], zhaoyun: ['heart', 'cool', 'thumbs', 'happy'], zhugeliang: ['cool', 'thumbs', 'question', 'happy'], machao: ['fire', 'cool', 'thumbs', 'angry'], pangtong: ['fire', 'laugh', 'cool', 'question'], huangzhong: ['laugh', 'cool', 'thumbs', 'fire'],
  rook: ['laugh', 'cool', 'fire'], sylas: ['heart', 'question', 'cool'], hrolf: ['joy', 'music', 'laugh', 'love'], morgash: ['angry', 'cool', 'fire'],
  nive: ['question', 'joy', 'surprised'], nyx: ['cool', 'love', 'angry'], coralie: ['love', 'heart', 'music'], celeste: ['heart', 'thumbs', 'happy'],
  briar: ['happy', 'love', 'joy'], durgan: ['cool', 'angry', 'thumbs'], rurik: ['joy', 'exclaim', 'fire'], hawke: ['thumbs', 'cool', 'sleepy'],
  jinx: ['laugh', 'joy', 'music'], vesper: ['cool', 'question', 'sweat'], kit: ['laugh', 'cool', 'surprised'], hana: ['heart', 'happy', 'love'],
  mei: ['joy', 'exclaim', 'laugh'], zahra: ['music', 'love', 'joy'],
  sumi: ['cool', 'question', 'thumbs', 'happy'], solenne: ['happy', 'heart', 'joy', 'love'],
  invo: ['music', 'happy', 'heart', 'joy'], zenvoker: ['cool', 'thumbs', 'question', 'happy'], brynn: ['joy', 'thumbs', 'happy', 'heart'], raija: ['happy', 'cool', 'joy', 'heart'], ayame: ['cool', 'thumbs', 'question', 'happy'], tobin: ['happy', 'thumbs', 'cool', 'joy'], barley: ['joy', 'heart', 'happy', 'laugh'], nils: ['happy', 'heart', 'cool', 'thumbs'], oren: ['thumbs', 'heart', 'cool', 'question'], aurel: ['joy', 'happy', 'heart', 'thumbs'], corin: ['thumbs', 'happy', 'cool', 'joy'], celine: ['heart', 'happy', 'thumbs', 'joy'], swordman: ['thumbs', 'cool', 'joy', 'happy'], thief: ['cool', 'thumbs', 'joy', 'question'], magefire: ['joy', 'cool', 'thumbs', 'happy'], mageice: ['cool', 'happy', 'thumbs', 'heart'], acograce: ['happy', 'heart', 'thumbs', 'joy'], acoward: ['heart', 'cool', 'happy', 'thumbs'], archer: ['cool', 'thumbs', 'happy', 'joy'], merchant: ['happy', 'joy', 'thumbs', 'heart'],
};
// STORY heroes Sergeant Odo + Nell (joined through Story mode) - pools + the Dowbrook Duo (docs/design/story_ch2_ch3.md §3.4)
Object.assign(IDLE_LINES, { odo: ['Quiet room. Too quiet. Monkeys like quiet rooms.', 'Stay close, everyone. A good guard counts heads.'], nell: ['I bet there is a secret path behind that wall.', 'Shh! I think I heard something squeak.'] });
Object.assign(TEASE_LINES, { odo: ['Halt! In the name of Dowbrook!', 'I have chased bigger things out of a grain store!'], nell: ['Over here, slowpoke!', 'Catch me if you can! You cannot!'] });
Object.assign(KILL_LINES, { odo: ['Gate secured!', 'One less troublemaker!'], nell: ['Bullseye! ...Pebble-eye!', 'Got you!'] });
Object.assign(CHEER_LINES, { odo: ['Well struck, friend!', 'That is the spirit!'], nell: ['Wow! Teach me that!', 'So cool! Again, again!'] });
Object.assign(HELP_LINES, { odo: ['Get behind my shield!', 'Hold on! The guard is coming!'], nell: ['Hang on! I am coming!', 'Here, eat a glowberry! Quick!'] });
Object.assign(THANKS_LINES, { odo: ['Thank you, friend. I owe you a soup.', 'Saved by a hero. I will tell the whole village.'], nell: ['Thank you! You are the best!', 'Phew! I owe you a glowberry!'] });
Object.assign(BOSS_LINES, { odo: ['That one is bigger than the village gate!', 'Shields up! Big one!'], nell: ['Whoa! That is the biggest thing I have ever seen!', 'I know a shortcut... away from THAT.'] });
Object.assign(BRAVE_LINES, { odo: ['Do not be scared. Stand behind me.', 'The dark is just night without a lantern. We have heroes.'], nell: ['I am not scared! ...Okay, a little.', 'Hold my hand? Just for a second.'] });
Object.assign(FLAG_LINES, { odo: ['Flag up! The village gate is shut!', 'Nobody touches this flag while I stand here.'], nell: ['Flag up! I can see the whole ridge from here!', 'I will keep watch. I have the best eyes in Dowbrook.'] });
Object.assign(CLEAR_LINES, { odo: ['All clear! Back to guard duty.', 'Room secured. Good work, everyone.'], nell: ['All clear! Can we have a picnic now?', 'Done! I know a shortcut to the next room!'] });
DUO_LINES.push(
  ['nell', 'odo', 'Uncle Odo, your helmet is crooked!', 'It is a style, young miss.', 'A crooked style!'],
  ['odo', 'nell', 'Nell, stay behind the shield.', 'I am behind the shield! ...Mostly.', 'Mostly is how the last helmet got stolen.'],
);
Object.assign(HERO_EMO, { odo: ['thumbs', 'cool', 'sweat', 'happy'], nell: ['joy', 'laugh', 'happy', 'surprised'] });
// Lu Bu (Peerless Warlord)
Object.assign(IDLE_LINES, { lubu: ['Is this all they sent? I expected an army.', 'Red Hare is restless. So am I.'] });
Object.assign(TEASE_LINES, { lubu: ['Come! Face the mightiest warrior under heaven!', 'Run. It will not help, but run.'] });
Object.assign(KILL_LINES, { lubu: ['Peerless!', 'Next!'] });
Object.assign(CHEER_LINES, { lubu: ['Not bad. Almost worthy of fighting beside me.', 'Ha! You have some fire after all!'] });
Object.assign(HELP_LINES, { lubu: ['Stay behind me! Nobody touches my comrades!', 'Hold on! The warlord is coming!'] });
Object.assign(THANKS_LINES, { lubu: ['...Thank you. Do not tell anyone.', 'I owe you one. I always pay my debts.'] });
Object.assign(BOSS_LINES, { lubu: ['Finally, a worthy opponent!', 'Big? Good. More to defeat.'] });
Object.assign(BRAVE_LINES, { lubu: ['The dark? I brought it with me.', 'Fear is my weapon, not my enemy.'] });
Object.assign(FLAG_LINES, { lubu: ['The flag stands where I stand.', 'Let them come for it. I am waiting.'] });
Object.assign(CLEAR_LINES, { lubu: ['Too easy. Next room.', 'The field is mine.'] });
DUO_LINES.push(
  ['lubu', 'machao', 'A horseman of Xiliang? Your horse is slower than mine.', 'Red Hare is fast. My spear is faster.', 'Then we race. Loser brushes both horses.'],
  ['zhangfei', 'lubu', 'Three-surnamed slave! Fight me!', 'You again? Bring your brothers. All three of you.', 'Ha! Exactly what we did last time!'],
);
Object.assign(HERO_EMO, { lubu: ['cool', 'fire', 'angry', 'thumbs'] });
const CTX_EMO = {
  idle: null, tease: ['laugh', 'sweat', 'question', 'happy', 'music'], kill: ['cool', 'fire', 'laugh'], cheer: ['thumbs', 'joy', 'surprised', 'happy'],
  help: ['exclaim', 'surprised'], hurt: ['sweat', 'cry'], thanks: ['love', 'heart', 'joy'], boss: ['surprised', 'exclaim', 'sweat'],
  brave: ['fire', 'angry', 'cool'], flag: ['joy', 'happy', 'thumbs'], clear: ['happy', 'music', 'joy', 'love'],
};

// ------------------------------------------------------------------ helpers
const pick = (L) => (L && L.length ? L[(Math.random() * L.length) | 0] : null);
const idOf = (a) => (a && a.hero ? a.hero.id : a && a.heroId) || null;
/** A line for hero `id` from `pool` (any hero's line as a fallback for unknown ids). */
export function lineOf(pool, id) { return pick(pool[id]) || pick(pool.bram); }
/** An emote for a context, sometimes the hero's own favourite. */
export function emoFor(ctx, id) {
  const fav = HERO_EMO[id];
  if (ctx === 'idle' || (fav && Math.random() < 0.3)) return pick(fav) || 'happy';
  return pick(CTX_EMO[ctx]) || 'happy';
}
/** A duo script for (a, b), either order, or null. -> [{who: 0|1, line}] */
function duo(a, b) {
  const L = [];
  for (const d of DUO_LINES) if ((d[0] === a && d[1] === b) || (d[0] === b && d[1] === a)) L.push(d);
  const d = pick(L);
  if (!d) return null;
  const first = d[0] === a ? 0 : 1;
  const out = [{ who: first, line: d[2] }, { who: 1 - first, line: d[3] }];
  if (d[4]) out.push({ who: first, line: d[4] });
  return out;
}
const live = (a) => a && !a.dead && !a.downed && !a.out && a.hero;
function heroesIn(world) {
  const out = [];
  for (const a of world.players) if (live(a)) out.push(a);
  for (const a of world.allies || []) if (live(a) && !a.isCompanion) out.push(a);   // STORY companions (Odo / Nell) borrow a kit, not its banter
  return out;
}
function nearestTo(list, a, maxD, skip) {
  let best = null, bd = maxD * maxD;
  for (const o of list) {
    if (o === a || (skip && skip.includes(o))) continue;
    const d = (o.x - a.x) ** 2 + (o.y - a.y) ** 2;
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}
function threat(world, x, y, r) {
  let n = 0;
  for (const e of world.enemies) if (!e.dead && !e._killed && e.hp > 0 && (e.x - x) ** 2 + (e.y - y) ** 2 < r * r) n++;
  return n;
}
function aliveEnemies(world) { let n = 0; for (const e of world.enemies) if (!e.dead && !e._killed && e.hp > 0) n++; return n + (world.pending ? world.pending.length : 0); }

// ------------------------------------------------------------------ rooms
const GAP = { idle: 0, kill: 6, low: 5, down: 4, revive: 3, boss: 0, flag: 5, clear: 0 };
const CD = { kill: 18, low: 14, down: 10, revive: 6, boss: 30, flag: 12, clear: 99 };
const CHANCE = { kill: 0.55, low: 0.6, down: 0.55, revive: 0.85, boss: 0.95, flag: 0.65, clear: 0.9 };

function state(world) {
  let B = world._banter;
  if (B) return B;
  B = world._banter = { lastT: -99, idleGap: 9 + Math.random() * 6, q: [], cds: {}, kills: new Map(), lowT: new Map(), bossAt: -1, emoT: 0, reactT: 0 };
  const ev = world.events;
  if (ev && ev.on) {
    ev.on('kill', (d) => {
      const s = d && d.source;
      if (!s || s.kind !== 'player' || !s.hero) return;
      let k = B.kills.get(s);
      if (!k || world.time - k.t > 2.5) { k = { n: 0, t: world.time }; B.kills.set(s, k); }
      k.n++;
      if (k.n === 3) trigger(world, 'kill', s);
    });
    ev.on('flagCaptured', (d) => {
      const ps = (d && d.players) || [];
      const a = ps.find(live) || null, f = d && d.flag;
      if (a) trigger(world, 'flag', a, null, f);
    });
    ev.on('playerRevived', (d) => { if (d && d.player && d.by) trigger(world, 'revive', d.player, d.by); });
    ev.on('playerDowned', (d) => { if (d && d.player && !d.out) trigger(world, 'down', d.player); });
    ev.on('bossIntro', () => { B.bossAt = world.time; });
    ev.on('roomClear', () => trigger(world, 'clear'));
    ev.on('roomWin', () => trigger(world, 'clear'));
  }
  return B;
}

/** Queue one exchange: steps = [{ent, line, emo, at (s from now)}]. */
function play(world, B, steps, ctx) {
  B.q.length = 0;
  for (const s of steps) B.q.push(Object.assign({ t: world.time + s.at, ctx }, s));
  B.lastT = world.time;
  B.idleGap = 11 + Math.random() * 9;
  if (ctx !== 'idle') B.cds[ctx] = world.time + (CD[ctx] || 10);
}

/** Context exchange (kill / flag / revive / down / low / boss / clear). Returns true when queued. */
function trigger(world, ctx, A = null, Bh = null, ref = null) {
  const B = state(world);
  if (world.over && ctx !== 'clear') return false;
  if (B.cds[ctx] && world.time < B.cds[ctx]) return false;
  if (world.time - B.lastT < (GAP[ctx] || 0)) return false;
  if (B.q.length && ctx !== 'boss' && ctx !== 'revive' && ctx !== 'clear') return false;
  if (Math.random() > (CHANCE[ctx] || 0.5)) return false;
  const H = heroesIn(world);
  if (!H.length) return false;
  const steps = [];
  switch (ctx) {
    case 'kill': {
      if (!live(A) || threat(world, A.x, A.y, 500) > 9) return false;
      const b = nearestTo(H, A, 640);
      steps.push({ ent: A, line: lineOf(KILL_LINES, idOf(A)), emo: emoFor('kill', idOf(A)), at: 0.1 });
      if (b) steps.push({ ent: b, line: lineOf(CHEER_LINES, idOf(b)), emo: emoFor('cheer', idOf(b)), at: 1.8 });
      const c = b && Math.random() < 0.3 ? nearestTo(H, A, 700, [b]) : null;
      if (c) steps.push({ ent: c, emo: pick(['surprised', 'thumbs', 'laugh']), at: 2.6 });
      break;
    }
    case 'flag': {
      const b = nearestTo(H, A, 720);
      steps.push({ ent: A, emo: emoFor('flag', idOf(A)), at: 0.2 });
      if (!b || threat(world, b.x, b.y, 500) > 8) return false;
      steps.push({ ent: b, line: lineOf(FLAG_LINES, idOf(b)), emo: emoFor('flag', idOf(b)), at: 1.4 });
      break;
    }
    case 'revive': {
      if (!A || !Bh) return false;
      steps.push({ ent: A, line: lineOf(THANKS_LINES, idOf(A)), emo: emoFor('thanks', idOf(A)), at: 1.5, keep: true });
      steps.push({ ent: Bh, emo: pick(['thumbs', 'happy', 'heart']), at: 2.9 });
      break;
    }
    case 'down': {
      const b = nearestTo(H, A, 760);
      if (!b) return false;
      steps.push({ ent: b, line: lineOf(HELP_LINES, idOf(b)), emo: 'exclaim', at: 0.6 });
      break;
    }
    case 'low': {
      const b = nearestTo(H, A, 560);
      if (!b) return false;
      steps.push({ ent: A, emo: emoFor('hurt', idOf(A)), at: 0.1 });
      steps.push({ ent: b, line: lineOf(HELP_LINES, idOf(b)), emo: emoFor('help', idOf(b)), at: 1.0 });
      break;
    }
    case 'boss': {
      const a = pick(H), b = nearestTo(H, a, 900);
      steps.push({ ent: a, line: lineOf(BOSS_LINES, idOf(a)), emo: emoFor('boss', idOf(a)), at: 0.2 });
      if (b) steps.push({ ent: b, line: lineOf(BRAVE_LINES, idOf(b)), emo: emoFor('brave', idOf(b)), at: 1.9 });
      const c = b ? nearestTo(H, a, 900, [b]) : null;
      if (c && Math.random() < 0.5) steps.push({ ent: c, emo: pick(['fire', 'angry', 'exclaim']), at: 3.0 });
      break;
    }
    case 'clear': {
      const a = pick(H), b = nearestTo(H, a, 900);
      steps.push({ ent: a, line: lineOf(CLEAR_LINES, idOf(a)), emo: emoFor('clear', idOf(a)), at: 0.9 });
      if (b) steps.push({ ent: b, line: lineOf(CHEER_LINES, idOf(b)), emo: emoFor('cheer', idOf(b)), at: 2.6 });
      for (const c of H) if (c !== a && c !== b && Math.random() < 0.6) steps.push({ ent: c, emo: pick(['joy', 'laugh', 'love', 'music', 'happy']), at: 1.4 + Math.random() * 2.4 });
      break;
    }
    default: return false;
  }
  if (!steps.length) return false;
  play(world, B, steps, ctx);
  return true;
}

/** Calm moment: two (sometimes three) nearby heroes chat. */
function idleChat(world, B) {
  if (aliveEnemies(world) > 3) return false;
  const H = heroesIn(world);
  if (H.length < 2) return false;
  const a = pick(H), b = nearestTo(H, a, 520);
  if (!b || threat(world, a.x, a.y, 650) > 0) return false;
  const ia = idOf(a), ib = idOf(b), steps = [];
  const script = Math.random() < 0.5 ? duo(ia, ib) : null;
  if (script) {
    script.forEach((s, i) => steps.push({ ent: s.who ? b : a, line: s.line, emo: i === 1 || Math.random() < 0.35 ? emoFor(i === 1 ? 'tease' : 'idle', idOf(s.who ? b : a)) : null, at: 0.1 + i * 2.0 }));
  } else {
    steps.push({ ent: a, line: lineOf(IDLE_LINES, ia), emo: Math.random() < 0.5 ? emoFor('idle', ia) : null, at: 0.1 });
    steps.push({ ent: b, line: lineOf(TEASE_LINES, ib), emo: Math.random() < 0.65 ? emoFor('tease', ib) : null, at: 2.0 });
  }
  const c = Math.random() < 0.4 ? nearestTo(H, a, 620, [b]) : null;
  if (c) {
    if (Math.random() < 0.7) steps.push({ ent: c, emo: pick(['laugh', 'music', 'sleepy', 'sweat', 'joy']), at: steps.length * 2.0 - 0.6 });
    else steps.push({ ent: c, line: lineOf(TEASE_LINES, idOf(c)), emo: emoFor('tease', idOf(c)), at: steps.length * 2.0 });
  }
  play(world, B, steps, 'idle');
  return true;
}

/** Player emote hotkeys -> emote on the hero; nearby CPU allies / summons / spirits answer. */
function playerEmotes(world, B) {
  for (const p of world.players) {
    if (p.isBot || !p.dev || p.out || p.dead) continue;
    const i = input.emotePressed ? input.emotePressed(p.dev) : -1;
    if (i < 0 || (p._emoCd || 0) > world.time) continue;
    p._emoCd = world.time + 0.45;
    const id = EMOTE_KEYS[i];
    emote(world, p, id);
    const near = heroesIn(world).filter((a) => a !== p && (a.isBot || a.isSpirit) && (a.x - p.x) ** 2 + (a.y - p.y) ** 2 < 760 * 760);
    near.sort((u, v) => ((u.x - p.x) ** 2 + (u.y - p.y) ** 2) - ((v.x - p.x) ** 2 + (v.y - p.y) ** 2));
    near.slice(0, 3).forEach((a, k) => {
      if (Math.random() > [0.75, 0.45, 0.25][k]) return;
      emote(world, a, pick(REPLY_EMO[id]) || 'happy', { delay: 0.45 + k * 0.35 + Math.random() * 0.4, quiet: true });
      if (k === 0 && world.time > B.reactT && Math.random() < 0.3 && a.say) {
        B.reactT = world.time + 6;
        B.q.push({ t: world.time + 0.9, ent: a, line: pick(REACT_LINES[id]), ctx: 'react' });
      }
    });
  }
}

/** One call per frame from world.update. */
export function updateBanter(world, dt) {
  const B = state(world);
  updateEmotes(world, dt);
  playerEmotes(world, B);
  if (world.cinematicT > 0 || world.paused) return;
  // queued lines / emotes
  if (B.q.length) {
    let j = 0;
    for (const s of B.q) {
      if (s.t > world.time) { B.q[j++] = s; continue; }
      const e = s.ent;
      if (!e || e.dead || e.out || (e.downed && !s.keep)) continue;
      if (s.line && e.say) e.say(s.line, 2.4, true);
      if (s.emo) emote(world, e, s.emo, { quiet: !!s.line });
    }
    B.q.length = j;
  }
  // boss intro: once the cinematic is over
  if (B.bossAt >= 0 && world.time - B.bossAt > 0.6) { B.bossAt = -1; trigger(world, 'boss'); }
  // low HP check (twice a second)
  B.emoT -= dt;
  if (B.emoT <= 0) {
    B.emoT = 0.5;
    for (const a of heroesIn(world)) {
      if (a.hp > a.maxHp * 0.3) continue;
      const last = B.lowT.get(a) || -99;
      if (world.time - last < 25) continue;
      B.lowT.set(a, world.time);
      if (trigger(world, 'low', a)) break;
    }
  }
  if (!B.q.length && !world.over && world.time - B.lastT > B.idleGap && world.time > 6) {
    if (!idleChat(world, B)) B.lastT = world.time - B.idleGap + 2 + Math.random() * 2;   // not calm: look again in 2-4 s
  }
}

// ------------------------------------------------------------------ camp (scenes/hub_npc.js)
/**
 * A short camp exchange between heroes a and b: [{who: 0 (a) | 1 (b), line, emo}]. `campLine(id)` = that hero's own
 * camp chatter (hub_npc lineFor idle), mixed in so the camp keeps its flavour.
 */
export function campScript(a, b, campLine) {
  const c = Math.random() < 0.8 ? convoFor(a, b) : null;   // camp talk: their own conversation (data/camp_talk/convos.js)
  if (c) return c.map((s, i) => ({ who: s.who, line: s.line, emo: i === c.length - 1 ? emoFor('tease', s.who ? b : a) : Math.random() < 0.3 ? emoFor('idle', s.who ? b : a) : null }));
  const d = Math.random() < 0.45 ? duo(a, b) : null;
  if (d) return d.map((s, i) => ({ who: s.who, line: s.line, emo: i === 1 ? emoFor('tease', s.who ? b : a) : Math.random() < 0.4 ? emoFor('idle', s.who ? b : a) : null }));
  const open = Math.random() < 0.5 && campLine ? campLine(a) : lineOf(IDLE_LINES, a);
  const out = [{ who: 0, line: open, emo: Math.random() < 0.5 ? emoFor('idle', a) : null }, { who: 1, line: lineOf(TEASE_LINES, b), emo: Math.random() < 0.7 ? emoFor('tease', b) : null }];
  if (Math.random() < 0.45) out.push({ who: 0, emo: pick(['laugh', 'happy', 'joy', 'love', 'sweat']), line: null });
  return out;
}
/** Camp: an NPC's answer emote / line to the player's emote. */
export function replyEmote(id) { return pick(REPLY_EMO[id]) || 'happy'; }
export function reactLine(id) { return pick(REACT_LINES[id]) || null; }
export { EMOTE_KEYS };
