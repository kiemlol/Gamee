// Camp actors: the player's hero and the NPC heroes (up to 15 with the 16-hero roster; Milo's bird Pip flies with him) (wander, warm up by the fire, chat, train on the dummy, wave).
// V3: heroes never shrink — the old ground-sitting pose squashed the sprite (sy 0.84) and snapped it 6-12 px, which
// read as "heroes near the fire glitch and become small". NPCs at a fire spot now STAND at full size facing the fire.
// Cosmetic AI only (Math.random is fine here). Used by src/scenes/hub.js.
import { isJobHero } from '../data/jobs.js';   // main jobs: one per adventurer, never a random / collectible hero
import { heroDrawScale } from '../data/heroes.js';
import { drawSprite, drawShadow, glow } from '../core/render.js';
import { clamp } from '../core/math.js';
import { animFrame, drawAnim, actionU, moveAction } from '../core/anim.js';
import { drawActor } from '../core/rig.js';
import { HEROES } from '../data/heroes.js';
import { heroInfo } from './hub_ui.js';
import { speechBubble } from './hub_ui.js';
import { SEATS, DUMMY, FIRE, clampWalk, randomPoint } from './hub_layout.js';
import { bitmonDirOf, bitmonWalkFrame } from '../data/heroes_bitmon.js';   // Bitmon b001..b020: their own 8-direction walk
import { assets } from '../core/assets.js';
import { drawPip } from '../game/companion.js';
import { drawKuri } from '../game/abilities_barley.js';
import { drawTofu } from '../game/abilities_nils.js';
import { drawPup, pupFor } from '../game/abilities_merchant_job.js';   // MAIN JOB MERCHANT chihuahua
import { input } from '../core/input.js';
import { activeProfile, heroUnlocked } from '../game/profile.js';
import { NPC_ROSTER } from '../data/explore_npcs.js';
import { emote, tickEmote, drawEmote } from '../game/emotes.js';
import { campScript, replyEmote, reactLine, HERO_EMO, EMOTE_KEYS } from '../game/banter.js';
import { campSolo, hasConvo } from '../data/camp_talk/index.js';   // camp talk: every hero's chatter + talk lines, two-hero conversations

export const HERO_H = 150;

/** V5.1: heroes with an unlock rule (HEROES[id].unlock, e.g. Liu Bei 'battlepass') stay out of the camp until the
 *  active adventurer unlocked them (profile.heroUnlocked - the same rule hub.js uses when it builds the NPC list;
 *  placeNpcs re-checks so a stale list can never show a locked hero). */
export function campHeroLocked(id, profile = null) {
  const h = HEROES[id];
  if (!h || (!h.unlock && !isJobHero(id))) return false;   // main jobs: only the adventurer's own
  let prof = profile;   // V8: hub.js passes its adventurer (headless runs have no globalThis.__game)
  try { if (!prof) prof = activeProfile(globalThis.__game); } catch (e) { prof = null; }
  return !heroUnlocked(prof, id);
}

/** In-character camp chatter. {name} = the active adventurer's name. */
export const LINES = {
  bram: { idle: ['I polished my pot. My helmet. Same thing.', "Stand behind me! ...Not THAT far behind.", "I'm not scared of the dark. The dark is scared of me.", 'Has anyone seen my sword? Oh. Hand. Right.', 'Tonight we feast! On... beans.', 'One day there will be songs about me. Gus promised.',
      'A world made of books? That is why my helmet smells like paper!',
      'I challenged the training dummy again. It is a draw. It is always a draw.',
      'Neko sold me a "lucky" spoon. No luck yet, but the soup is great.',
      'If I fall into a story about dragons, somebody pull me out by the boots.'],
    greet: ['Hey, {name}! Ready to bonk some goblins?', '{name}! I saved you a seat by the fire!', '{name}! I guarded your seat. From a squirrel. It was a tough fight.', 'Welcome back, {name}! Snacks? Asking for the whole camp.'], win: ['Three cheers for {name}!', 'Legendary, {name}!'], lose: ["We'll get them next time, {name}!"] },
  mira: { idle: ['Goblins hate fire. I agree with goblins on nothing else.', 'Please stop touching my books.', 'Statistically, the shrine is the safest spot. I checked.', 'Fire solves most problems. The rest need more fire.', "Don't stand so close, my glasses fog up.", 'Footnote: monsters are rude.',
      'A world made entirely of books. Finally, a place that makes sense.',
      'The Gloom smudges books. That is vandalism.',
      'I set the dummy on fire for science. Twice. Same result.',
      'Margaret\'s maps have footnotes. I respect that woman.'],
    greet: ['Oh, {name}. Try not to trip over the logs.', '{name}! Have you read the notice board? Do.', '{name}. You are late. I wrote it down.', 'Ah, {name}. Sit. I need someone to listen to my theory.'], win: ['Acceptable work, {name}. Very acceptable.'], lose: ['A setback is just data, {name}.'] },
  fen: { idle: ['Race you to the signpost! ...I won.', 'I counted 47 fireflies. 48! 49!', 'Too slow, too slow!', 'I can hit that dummy from here. Watch!', 'Sleep is for people without arrows.', "Let's GO already!",
      'If every story is a book, I want to run through ALL of them!',
      'I hit the training dummy ten times! It did not even blink!',
      'Mei says she is faster than me. RACE. NOW.',
      'I ran to the Market and back. Twice! Jin Bao did not even look up.'],
    greet: ['{name}! Race me! Go!', 'Hiya {name}! Did you see me run?', '{name}! Finally! I have been waiting for, like, a whole minute!', 'Tag, {name}! You are it! ...Why are you not running?'], win: ['WOOHOO! {name} did it!'], lose: ['Shake it off, {name}! Again!'] },
  rosa: { idle: ['*yawn* ...I am awake. I am awake.', 'Remember to eat something warm.', 'The light protects us. So do snacks.', 'If you get hurt, come find me. Slowly, please.', 'The shrine hums at night. Like a lullaby.', 'Five more minutes...',
      'A world made of books... so this is a bedtime story? *yawn*',
      'I bandaged the training dummy. It looked so tired.',
      'Hana\'s tea is so nice. One cup and I am asleep...',
      'I will keep the light burning. After a little nap.'],
    greet: ['Welcome back, {name}... *yawn*', 'Stay safe out there, {name}.', 'Oh, {name}... did you sleep well? I did. Twice.', 'Welcome home, {name}. Any scrapes? Let me see.'], win: ['I prayed for you, {name}. It worked!'], lose: ['Rest now, {name}. The light still burns.'] },
  yuki: { idle: ['Too warm here.', "Don't.", "The fire is fine. I'm not sitting near it.", 'Talk less. Train more.', 'I froze a goblin once. It was an improvement.', 'Hm.',
      'Too many books. Too few quiet corners.',
      'The dummy froze. It did not complain. I like the dummy.',
      'Nova wants to study my frost. No.',
      'Gloom. Purple. Annoying.'],
    greet: ['{name}.', 'Hmph. {name}.', '...{name}. Welcome back. Do not make it weird.', 'Back, {name}? Good. Now quiet.'], win: ['...Not bad, {name}.'], lose: ['Again, {name}. Colder this time.'] },
  gus: { idle: ['LA LA LAAA! Sorry. Warming up.', 'This campfire needs a ballad!', 'Who wants song number 312?', 'My lute has one string left. The loud one.', "Every hero needs a soundtrack. You're welcome.", 'Clap along, Yuki! ...No? Okay.',
      'A world of books! That means a world of SEQUELS! LAAA!',
      'Hrolf\'s saga has forty verses. Mine has forty-ONE. Just saying.',
      'I wrote a ballad for the training dummy. It did not clap. Tough crowd.',
      'Zahra dances, I play! Together we are a whole festival!'],
    greet: ['A song for {name}! LAAA!', '{name}! My favourite audience!', '{name}! I just finished verse ninety! You are in it!', 'Make way, make way! {name} has returned! Drumroll!'], win: ['The Ballad of {name}! Verse one!'], lose: ['A sad song for {name}... then a happy one!'] },
  brakka: { idle: ['BRAKKA HUNGRY! Brakka also brave.', 'Small humans! Brakka protect you!', "This axe? Grandmother's. She was bigger.", 'Brakka hug dummy too hard. Need new dummy.', 'Feast! Fight! Feast again!', "Brakka cry at Gus's songs. Good songs.",
      'Brakka read a book once. It was about axes. Good book.',
      'Hrolf hug strong. Almost as strong as Brakka hug.',
      'Training dummy fell over again. Brakka say sorry. Dummy not answer.',
      'Purple smoke make stories sad. Brakka smash purple smoke!'],
    greet: ['{name}! Brakka happy!', 'Strong {name}! Arm wrestle later!', '{name}! Brakka save meat for you! Brakka only eat half!', 'HO! {name} back! Brakka give big hug! Careful, ribs!'], win: ['BRAKKA PROUD OF {name}!'], lose: ['Brakka carry {name} home. Next time we smash!'] },
  sera: { idle: ['Darling, the fire is jealous of my hair.', 'Must you stand in my light?', "I could burn this whole forest. I won't. You're welcome.", 'Ugh, ash on my dress again.', 'A true sorceress never runs. She sashays.', "Oh fine, I'll save you all. Again.",
      'A world of books, and I am clearly the cover art.',
      'Zahra dances beautifully. Second most beautifully. After me walking.',
      'Emma wears purple. I wear flames. We are both iconic, darling.',
      'The Gloom smudged a page once. I glared at it until it apologised.'],
    greet: ['Ah, {name}, darling!', '{name}! Do you like my flames? Of course you do.', '{name}, darling! You may admire me now.', 'Oh, {name}! Lovely timing. My hair is perfect today.'], win: ['Magnificent, {name}! Almost as good as me.'], lose: ['Chin up, {name}. Dramatic comebacks are the best kind.'] },
  garrick: { idle: ['Reloading!', 'Powder dry. Boots polished. Ready.', 'Keep your formation, recruit.', 'That dummy is at thirty paces. Child\'s play.', 'Discipline wins wars. So do muskets.', 'At ease. For now.',
      'Harok claims he never misses. I have filed a formal request for proof.',
      'Training dummy at thirty paces. Struck six times. It did not flinch. Respect.',
      'A world of books. Then I shall keep my powder far from the pages.',
      'Rook borrowed one of my boots. Investigating.'],
    greet: ['{name}. Report!', 'Good to see you, {name}. Stand tall.', '{name}. Present and accounted for. Good.', 'At ease, {name}. The camp held while you were away.'], win: ['Well fought, {name}. Mission accomplished.'], lose: ['Regroup, {name}. We march at dawn.'] },
  sora: { idle: ['The stars are whispering again...', 'Every campfire is a tiny sun, if you squint.', 'I counted the stars once. I lost count at forever.', 'Shh. The moon is listening.', 'Dreams are just constellations we can touch.', 'The night sky is my favourite library.',
      'Every star is a book someone left open. That is why they shine.',
      'Alice\'s fireflies and my stars are becoming friends.',
      'Nova asked if stars are made of snow. I said: only the shy ones.',
      'The Gloom cannot smudge the night sky. It is too big a page.'],
    greet: ['Oh, {name}... you shine brighter today.', 'The stars said you would come, {name}.', '{name}... the moon saved you a little light.', 'Welcome back, {name}. Your star is twinkling tonight.'], win: ['{name}, you were a shooting star out there.'], lose: ['Even stars rest, {name}. Tomorrow we glow again.'] },
  // V5 heroes
  liubei: { idle: ['Come, sit. There is always room by the fire.', 'I wove sandals by a fire like this once. Simpler days.', 'A camp full of friends is worth more than a palace.', 'Kindness first. Then the swords.', 'The red sword for courage, the blue for calm.', 'My brothers would have liked this place.',
      'Our tale was written long ago. In Arcadus, I am glad to add new pages.',
      'Second brother guards the fire. Third brother guards the sake.',
      'Every hero here came from a different book. Yet we share one fire.',
      'Straw sandals at the Market? Too pricey. I weave better.'],
    greet: ['Welcome back, {name}. Sit, rest a while.', '{name}! The fire is warmer with you here.', '{name}, my friend. Come, the fire has a place for you.', 'Ah, {name}! You look tired. Eat first, then tell me everything.'], win: ['Splendid, {name}! The people are safer because of you.'], lose: ['Rest, {name}. A fallen banner can always be raised again.'] },
  // V7 heroes (Spearmen)
  guanyu: { idle: ['The fire is warm. The night is long. I keep watch.', 'Honour is a blade you sharpen every day.', 'Elder brother cooks, third brother drinks, I keep guard. It works.', 'The Green Dragon rests. So should you.', 'I read the Spring and Autumn Annals by firelight. Join me?', 'A long beard keeps the wind off. A practical choice.',
      'Our oath was written in an old book. In Arcadus, it still holds.',
      'The training dummy has fallen nine times today. Its spirit is admirable.',
      'Morgash wishes to duel me. I told him: after tea.',
      'Third brother has hidden a gourd under my seat again. I can smell it.'],
    greet: ['Welcome back, {name}. I kept your seat.', '{name}. Your steps are steadier than before. Good.', '{name}. You return with honour. Sit.', 'Well met again, {name}. The night watch is easier with you here.'], win: ['Honourably done, {name}.'], lose: ['Rise again, {name}. That is how a warrior is measured.'] },
  zhangfei: { idle: ['WHO WANTS SAKE?! ...Nobody? More for me!', 'I could wrestle a bear. Is there a bear? I will wait.', 'My big brothers say I am too loud. HA! Nonsense!', 'This fire needs more wood! And more meat!', 'The Serpent Spear is hungry. So am I!', 'Peach Garden Oath! Best party ever!',
      'A world made of books?! Then where is the book about SAKE?!',
      'Hrolf has mead! Brakka has meat! I have sake! THIS IS A FEAST!',
      'I roared at the training dummy. It did not roar back. COWARD!',
      'Big brother says no sake before battle. Good thing there is no battle NOW!'],
    greet: ['HA! {name}! Sit, drink, eat!', '{name}! You are back! Let us celebrate!', '{name}! HA! Arm wrestle me! Loser pours the next cup!', 'OI, {name}! You are late for the party! There is always a party!'], win: ['HAHA! A feast for {name}!'], lose: ['Bah! Next time we roar louder, {name}!'] },
  zhaoyun: { idle: ['Shh. Adou is sleeping. ...He sleeps through battles, but not through Zhang Fei.', 'I polish my spear while the young lord naps. Two quiet jobs.', 'A spear protects best when the heart behind it is gentle.', 'At Changban the whole army chased me. I only remember the baby laughing.', 'Rest, friends. I will keep the first watch.', 'White armour shows every speck of mud. I wash it every night.',
      'Every book here has a hero in it. Ours has a baby too.',
      'Lord Liu Bei trusted me with his son. I will not drop that trust. Or the baby.',
      'The training dummy did not stand a chance. Neither did its friend.',
      'Adou likes the songs of Gus. He falls asleep in the first verse.'],
    greet: ['Welcome back, {name}. Shh, the young lord is asleep.', '{name}! Good to see you safe. Adou missed you. I think.', '{name}. The road was long? Sit, rest. I will keep watch.', 'Well met again, {name}. My spear is ready when you are.'], win: ['A clean ride, {name}! Well done.'], lose: ['We ride again tomorrow, {name}. No one is left behind.'] },
  zhugeliang: { idle: ['The east wind will come. It always does, if you are patient.', 'Liu Bei came to my cottage three times. The third time, I had tea ready.', 'A fan is a fine weapon. It cools the mind before the battle.',
      'At Red Cliffs I borrowed the east wind. I still have not given it back.', 'I read the stars last night. They say we should eat first.', 'Zhang Fei calls me fan boy. I call him my favourite variable.',
      'Every book in this camp is a battle plan, if you read it the right way.', 'The white dragons sleep in my fan. Do not wake them for nothing.'],
    greet: ['Welcome back, {name}. I foresaw your return. Roughly.', '{name}, sit. The tea is warm and the plan is ready.', 'Ah, {name}. The wind told me you were near.', '{name}! Good. My plan needed one more brave friend.'],
    win: ['A flawless plan, {name}. Well executed.'], lose: ['A setback, {name}. The wind will turn for us next time.'] },
  machao: { idle: ['My father Ma Teng taught me to ride before I could walk.', 'Xiliang horses are the fastest under heaven. I will race anyone.', 'The lion helmet is heavy. So is the name Ma Chao. I carry both.', 'I swore to avenge my father. Now I swear to protect my new family too.', 'Lord Liu Bei gave a lost lion a home. I will not forget it.', 'Zhao Yun rides well. Not as well as me, but well.', 'Every horse in this camp knows my voice. The goats too.', 'The training dummy fell in one charge. I asked for a stronger one.'],
    greet: ['{name}! Saddle up, the day is young!', 'Welcome back, {name}. The horses missed you. So did I.', '{name}. You look tired. Ride with me tomorrow, you will feel alive.', 'Ha! {name} returns! Xiliang salutes you!'],
    win: ['A glorious charge, {name}!'], lose: ['We ride again, {name}. A lion does not stay down.'] },
  huangzhong: { idle: ['They said I was too old for war. Then came Mount Dingjun.', 'Age is just a number. My arrows cannot count anyway.',
      'Xiahou Yuan thought an old man was no threat. He thought wrong.', 'Guan Yu once called me an old soldier. I called him a young one. Now we are friends.',
      'Every morning: one hundred arrows, one bowl of rice, no complaints.', 'My beard is white, but my aim is golden.',
      'The young ones run so fast. I let my arrows do the running.', 'The training dummy has seven arrows in the same hole. Yes, I am showing off.'],
    greet: ['{name}! Back from the field? Good, sit with an old man.', 'Welcome back, {name}. Still in one piece? Hah, like me.', '{name}! Draw a bow with me before supper.', 'Ah, {name}. My eyes are old, but I saw you coming a mile away.'],
    win: ['A fine hunt, {name}! Young and old, side by side.'], lose: ['Hmph. At Mount Dingjun we waited for the right moment too, {name}. Next time.'] },
  pangtong: { idle: ['People judge me by my face. Then they hear my plan and stop laughing.', 'Kongming has his east wind. I have embers. Mine are warmer.',
      'Master Sima Hui called us the Sleeping Dragon and the Young Phoenix. The dragon got the better hat.', 'I once drank for a hundred days and cleared every case in half a day. Do not tell Liu Bei.',
      'Chains are a strategy. Tie the enemy together and they trip over each other.', 'There is a slope somewhere called Fallen Phoenix. I plan to never visit it.',
      'This straw cape keeps the rain off. Mostly it keeps the birds off.', 'The training dummy asked for a rematch. I chained it to the fence.'],
    greet: ['{name}! Back already? Good, my plan needed someone sensible.', 'Ah, {name}. Sit. Ignore the hair, listen to the plan.', '{name}! The phoenix says hello. I am the phoenix.', 'Welcome back, {name}. Kongming bet you would be late. I won.'],
    win: ['Chained, burned, done. Nice work, {name}!'], lose: ['Phoenixes rise again, {name}. So do we.'] },
  thorgar: { idle: ['This campfire needs more boom.', 'Who moved me powder barrel? WHO?', 'A dwarf without a beard is just a short human.', 'I once blew up a mountain. On purpose. Mostly.', 'Mind the fuse, lad.', 'Polish the cannon, polish the beard. Daily routine.',
      'Rurik carves runes on his shells. I carve "BOOM" on mine. Same thing.',
      'A world of paper, ye say? I will mind me fuse.',
      'Durgan wants me to bow. I bowed to pick up me powder. Close enough.',
      'That training dummy has more patches than me old boots.'],
    greet: ['Ho, {name}! Ready to make some noise?', '{name}! Mind me cannon, it bites.', 'Oi, {name}! Back in one piece? Good. Ye still owe me a barrel.', '{name}! Pull up a stump, lad. The fire is nearly loud enough.'], win: ['HA! A blast of a run, {name}!'], lose: ['Dust yerself off, {name}. More powder next time!'] },
  rei: { idle: ['...', 'I am not hiding. I am resting in the shadows.', 'Footsteps. Fen again.', 'The mask stays on.', 'Sharp blades, quiet steps.', 'The night is honest. I like that.',
      'Vesper is quiet. I like Vesper.',
      'Kitty tried to steal my mask. Kitty has lost a sleeve.',
      'Books have shadows between the pages. I live there.',
      'The dummy has no weak spots left. I checked them all.'],
    greet: ['You are back, {name}.', 'Welcome back, {name}. I saw you coming.', '{name}. You were followed. By Fen.', '...{name}. Good. You are safe.'], win: ['Clean work, {name}.'], lose: ['We strike again, {name}. Quieter.'] },
  milo: { idle: ['Potions! Maps! Slightly used spoons!', 'Pip, stop eating the merchandise.', 'Everything has a price. Friendship is free. Mostly.', 'I found this hat in a dungeon. Very lucky hat.', 'Buy one, get one... eventually!', 'Pip says hi. Pip always says hi.',
      'A world of books means a world of customers! Pip, get the cart!',
      'Kitty keeps "borrowing" my coins. Pip keeps "borrowing" them back.',
      'Neko and I have a deal: she sells potions, I sell everything else.',
      'The Market has better prices today. Do not tell Neko I said that.'],
    greet: ['{name}! My favourite customer!', 'Welcome back, {name}! Special deals today!', '{name}! I saved you a bargain! It is slightly used!', 'Pip, look! It is {name}! Our best customer!'], win: ['Profit! I mean, victory! Well done, {name}!'], lose: ['No refunds on bad days, {name}. But tomorrow is on sale!'] },
  // V8 Explore heroes (their heroes_v8 voice.camp / voice.greet lines and, once recruited, their Explore camp lines
  // are merged in by pool(); win / lose use GENERIC)
  rook: { idle: ['The Salty Biscuit is still leaking. I named the leak. Her name is Gertrude.',
      'A world of books means a world of treasure maps. Arcadus, here I come!',
      'Mary says the sea misses me. Of course it does. I am wonderful.',
      'I dueled the training dummy. It never moved. Coward.'],
    greet: ['Ahoy, {name}! Fancy a rematch? No? Coward. I like you.', '{name}! Captain Rook salutes you! With his free hand.'] },
  sylas: { idle: ['I attempted a joke today. Nobody laughed. I believe it was a very good joke.',
      'A rabbit sleeps by my boot. I will not move until morning.',
      'In Arcadus, even the forests are stories. I guard mine with care.',
      'Isabel\'s bear sat on me. I have forgiven him. Mostly.'],
    greet: ['Peace, {name}. The camp is calm tonight.', 'Welcome back, {name}. I counted your steps. You walk lighter now.'] },
  hrolf: { idle: ['Brakka and I had a hugging contest. We both lost. Our ribs won.',
      'My saga has forty-two verses now. Gus is jealous!',
      'A world of books? Then somewhere there is a saga about ME! SKOL!',
      'My longship is still frozen in Frostvein Lake. She is very patient.'],
    greet: ['HAIL, {name}! Sit! I will sing you verse one! Of forty-two!', '{name}! Come here, friend! HUG! ...Too hard? Sorry!'] },
  morgash: { idle: ['Morgash beat the training dummy. Not satisfying.',
      'Hana made Morgash a sandwich. Morgash will protect Hana forever.',
      'The Gloom tastes like old ink. Morgash does not like it.',
      'Guan Yu duels Morgash after tea. Morgash drinks fast.'],
    greet: ['{name}. Morgash waited. Not because Morgash missed you.', 'You return, {name}. Good. Morgash saved you half a sandwich.'] },
  nive: { idle: ['Note: in Arcadus, snow falls differently in every book. Fascinating!',
      'Yuki\'s frost is perfect. She will not let me measure it. Yet.',
      'I took notes on the training dummy. It is mostly straw and regret.',
      'Margaret lent me a map. I have already added three snowball sightings!'],
    greet: ['{name}! Hold still, I am writing down your heroic pose!', 'Welcome back, {name}! Did you see any glowing snowballs out there?'] },
  nyx: { idle: ['The Gloom is purple. I am purple. Please stop comparing us.',
      'Lisa says purple is not her colour. Good. It is mine.',
      'I hexed the training dummy. Now it has cat ears. You are welcome.',
      'My spirits like this camp. They told me. Do not tell anyone they told me.'],
    greet: ['Oh. {name}. I was not waiting for you. I was... standing here.', '{name}! Finally. The camp is so dull without some drama.'] },
  coralie: { idle: ['Rook calls himself a sea captain. Darling, he sails puddles.',
      'I tried to teach the training dummy to swim. It sank. Dramatically.',
      'Somewhere in Arcadus is a book that is all ocean, darling.',
      'Neko wants fish. I said I would ask them nicely.'],
    greet: ['Darling {name}! You look parched. Have some sea breeze!', 'Welcome back, {name}, darling! The fish send their regards.'] },
  celeste: { idle: ['Whoever stacked those crates, please do it again. Neatly.',
      'Sir Glimmer saved a moth from Vesper. Knighted again!',
      'Arcadus reminds me of the royal library back home.',
      'The Market queue was a mess. I drew a line. Follow it.'],
    greet: ['Good evening, {name}. Your collar is crooked. There. Better.', 'Welcome back, {name}. The fireflies have been asking about you.'] },
  briar: { idle: ['Bramble tried to hug the training dummy. Now we need a new dummy.',
      'The trees here whisper stories from other books!',
      'Sylas is very serious. Bramble sits on him so he can relax.',
      'I talked to a rock today. It did not answer. Rocks are shy.'],
    greet: ['{name}! Bramble says hi! ...From on top of your bag.', 'Hi, {name}! I grew you a flower! Bramble only ate half of it.'] },
  durgan: { idle: ['If anyone sees Grumbo, tell him... nothing. The king says nothing.',
      'This camp has no stairs. Finally, a kingdom worth ruling.',
      'I have decreed the training dummy a knight. It has served bravely.',
      'In my book I ruled for a hundred chapters. Here: chapter one.'],
    greet: ['Ah, {name}. You may approach the king. Mind the royal knees.', '{name}! The king welcomes you. End of speech.'] },
  rurik: { idle: ['I carved a rune into the training dummy. Now it whistles when you hit it!',
      'Thorgar says runes are just fancy boom. He is not wrong.',
      'Arcadus books have tiny runes in the margins!',
      'The Sun Rune beat me again. Ten years and counting!'],
    greet: ['{name}! New rune! It means "welcome"! ...Or "cabbage".', 'Hail, {name}! Want your name carved on a shell? Free of charge!'] },
  hawke: { idle: ['Garrick wanted proof I never miss. I shot his hat off.',
      'That training dummy stands straighter than half the recruits I trained.',
      'Bolt and Rivet found a suspicious rock. It was a rock.',
      'In my book, the war never ended. I like this one better.'],
    greet: ['Back in one piece, {name}? Hmph. Good soldier.', 'At ease, {name}. Bolt, stop scanning the commander.'] },
  jinx: { idle: ['A squeaky cushion on Durgan\'s royal stump. Best day ever!',
      'I painted a smile on the training dummy. You are welcome!',
      'In my old book, laughing was banned. Now I am catching up!',
      'Sylas told a joke today. I laughed so hard I fell off a log. It was terrible!'],
    greet: ['{name}! Pull my finger! ...No? Smart. You are learning.', 'Ta-da! {name} appears! The crowd goes wild! (The crowd is me.)'] },
  vesper: { idle: ['Arcadus has a book about a Count. I have read it. Twice. Taking notes.',
      'Something fluttered near the fire. It was not a moth. I was not worried.',
      'The dummy has a stake in it now. Practice.',
      'Sakura and I sat in silence for an hour. Best conversation all week.'],
    greet: ['Evening, {name}. Garlic? For luck.', '{name}. Back before sundown. Smart.'] },
  kit: { idle: ['I picked Neko\'s lock. She was waiting inside. Smiling.',
      'Every book in Arcadus has a treasure chapter. I just skip to it.',
      'The Market is full of pockets. I am NOT looking at them. Much.',
      'Sakura took my sleeve. I took her hairpin. Even.'],
    greet: ['Hey, {name}. Nice pouch. Just looking! Just looking.', '{name}! You are back. Count your coins. ...Joking. Mostly.'] },
  hana: { idle: ['I served tea to the training dummy. It was very polite about it.',
      'Morgash asked for a fourth sandwich. I made him a fifth, just in case.',
      'Every guest must leave happier. Even the rude ones.',
      'Every book here has its own tea. I have tried three hundred!'],
    greet: ['Welcome back, {name}! Please, sit. The tea is just right.', 'Ah, {name}! You look tired. One cup, then rest. I insist.'] },
  mei: { idle: ['Fen says she is faster than me. Cute. Very cute.',
      'I delivered to every book in Arcadus! Well, three. FAST!',
      'I hit the training dummy forty times before it noticed. Then forty more!',
      'Waiting is the worst. Is it time yet? Now? NOW?'],
    greet: ['Hi hi, {name}! You took forever! ...It was ten minutes. FOREVER!', '{name}! Quick, quick, tell me everything! Faster!'] },
  zahra: { idle: ['Gus plays, I dance. Together we make the fire jealous.',
      'I taught the dummy to dance. It has two left sticks.',
      'Every book in Arcadus has its own music. I want to dance to all of it.',
      'The Sun Dance wakes sleeping springs. Maybe smudged stories too.'],
    greet: ['{name}, darling! Dance with me! Just one step!', 'Welcome back, {name}! The show missed its star guest!'] },
  sumi: { idle: ['A spell is just a word written with enough feeling.', 'Solenne reads the sun. I write the night. We argue about the morning.', 'I spilled ink on the map again. Now there is a new lake.', 'The Moonwell Keepers wrote a thousand books. I have read four hundred. So far.', 'My brush is called Longtail. It does not like being used as a walking stick.', 'Every glyph I write has to be perfect. The imperfect ones explode early.', 'I practise one character a hundred times a day. Today it was \'patience\'.', 'The training dummy has a poem written on it now. It did not ask for one.'],
    greet: ['{name}! Back already? Let me finish this stroke.', 'Welcome back, {name}. I wrote your name in my journal today.', '{name}. Careful, the ink is still wet.', 'Ah, {name}! I saved you a page.'],
    win: ['A story worth writing, {name}!'], lose: ['Every story has a hard chapter, {name}. We turn the page.'] },
  solenne: { idle: ['The sun sigils say tomorrow will be bright. The tide sigils say bring a towel.', 'Sumi writes too fast. Half his spells have spelling mistakes.', 'Every page of my book is warm. I use it as a pillow.', 'At the Moonwell, we read the sun by day and the tide by night.', 'A sun circle is like a hug that also heals you.', 'The Gloom hates two things: sunlight and good friends.', 'I tried to read the campfire. It only said \'more wood\'.', 'When the tide and the sun agree, anything is possible.'],
    greet: ['{name}! You are back! The sun came out just for you.', 'Good morning, {name}! ...It is always morning when friends come home.', 'Welcome back, {name}. Sit in the light, you look tired.', '{name}! My sun sigil glowed a moment ago. Now I know why.'],
    win: ['Bright work, {name}! Bright work!'], lose: ['The sun sets, {name}, but it always rises again.'] },
  invo: { idle: ['Every stained-glass window has a song inside. You just have to listen.', 'My orbs hum along when I sing. The purple one is always off-key.', 'Zenvoker says I sing too loud. The moon has never complained.', 'I practise my scales by the campfire. The fire crackles in rhythm.', 'A crescent moon is a smile in the sky. I try to sing it back.', 'The choir of the moon temple had a hundred voices. Now I sing for all of them.', 'If you hear humming at night, it is only me. Or my orbs.', 'I once sang a meteor out of the sky. By accident. Please do not tell anyone.'],
    greet: ['{name}! You are back! I will sing you a welcome song.', 'Welcome home, {name}. The moon told me you would come tonight.', '{name}! Sit down, the chorus is about to start.', 'Ah, {name}! Your footsteps have a nice rhythm.'],
    win: ['A finale worth a standing ovation, {name}!'], lose: ['Even a sad song ends, {name}. Then a new one begins.'] },
  zenvoker: { idle: ['Red for courage, blue for calm, purple for wonder. My orbs never agree on dinner.', 'From the Starveil you can see every star at once. It is very hard to sleep.', 'Invo sings to the moon. I just ask the stars politely.', 'Ice is only water that decided to stand still.', 'A beam from the sky is easy. Aiming it kindly is the hard part.', 'My orbs follow me everywhere. Even to the bath. Especially to the bath.', 'The Starveil is a curtain of stars. I am its very tired doorman.', 'I froze the training dummy. It looked so peaceful.'],
    greet: ['{name}. The stars said you would return. They are rarely wrong.', 'Welcome back, {name}. My red orb missed you. The others pretend not to.', '{name}! Stand still, I will count the stars on your cloak.', 'Ah, {name}. The veil is calmer when you are home.'],
    win: ['Bright as a comet, {name}.'], lose: ['Stars fall too, {name}. They light up the sky on the way.'] },
  brynn: { idle: ['I polish my sword every night. It is longer than my bed, so it takes a while.', 'The feather on my cap is from a hawk who stole my lunch. We are friends now.', 'One day I will be a real knight. Until then, I am a very loud squire!', 'Braids are practical. Nothing gets in my eyes when I lunge.', 'One hundred lunges before breakfast. Two hundred if I overslept.', 'My captain says a good squire guards the camp first. So I am guarding. Very hard.', 'When I spin my sword, everyone cheers. Then I get dizzy. They still cheer.', 'This kepi was my mother\'s. She was a squire too.'],
    greet: ['{name}! Squire Brynn reporting! The camp is safe!', 'Welcome back, {name}! Did you bring me any new sword moves?', '{name}! Spar with me before dinner?', 'Ah, {name}! I kept your seat by the fire warm!'],
    win: ['Victory, {name}! That deserves a salute!'], lose: ['We will train harder, {name}. Next time we win.'] },
  raija: { idle: ['My crown is very small. My lightning is not.', 'I practise on the clouds. The clouds have stopped complaining.', 'A princess should be polite. So I always say please before the thunder.', 'My hair is in a bun so it does not stand up when I cast. It still does a little.', 'The golden orb on my staff was a gift from the sky. Literally. It fell on my head.', 'Five bolts in a row is my record. I am aiming for six.', 'Thunderstorms are just the sky clapping for me.', 'Do not touch my staff right after a fight. Trust me.'],
    greet: ['{name}! The Thunder Princess welcomes you back!', 'Welcome home, {name}. I kept the storm away for you.', '{name}! Come watch me zap a cloud!', 'Ah, {name}. My orb lit up when you arrived.'],
    win: ['A thunderous victory, {name}!'], lose: ['Even storms pass, {name}. Next time we win.'] },
  ayame: { idle: ['I brew my venom by the fire. Do not drink from the green cup.', 'A good kunoichi is never seen. A great one is never late for dinner.', 'My hood keeps the rain off. And the hair out of my eyes. Mostly the hair.', 'Two kunai. One for the monster, one for spreading butter.', 'The knee patches are real. I fall off a lot of roofs.', 'Green mist is pretty, but do not stand in it. Ever.', 'I tested my poison on a training dummy. It looks sick now.', 'Shh. If you are quiet, you can hear the fire crackle.'],
    greet: ['{name}. You are back. I knew before you walked in.', 'Welcome back, {name}. Nobody followed you. I checked.', '{name}! Want to see a new kunai trick?', 'Ah, {name}. Sit. Not on the green cushion.'],
    win: ['Quick and quiet, {name}. Well done.'], lose: ['We will strike again, {name}. Patience.'] },
  tobin: { idle: ['I took my crossbow apart and put it back together. There is one spare gear. It is fine.', 'These goggles are for sparks. And for looking cool.', 'Fen says bows are better. Fen has never met my turret.', 'My turret needs a name. I am thinking Mister Bolts.', 'Brass is the best metal. It shines AND it shoots.', 'I once built a crossbow that shoots sandwiches. Lunch delivery!', 'The ballista folds into my backpack. Mostly.', 'If you hear clicking at night, that is just me tuning springs.'],
    greet: ['{name}! You are back! Need anything repaired?', 'Welcome back, {name}. I upgraded the camp gate. It squeaks less now.', '{name}! Come see my new gear trick!', 'Ah, {name}. Careful, the bench is covered in springs.'],
    win: ['Perfect shot, {name}! Precision engineering!'], lose: ['Back to the workbench, {name}. Next time we win.'] },
  barley: { idle: ['Kuri ate three carrots today. He says he did not.', 'An apple a day keeps the monsters away. Mostly because I hit them with the mace.', 'Fresh fruit! Half price for heroes! ...Full price for goblins.', 'My straw hat came from my grandpa. The red band is new.', 'The mace? It is for cracking walnuts. And goblins.', 'Kuri guards the basket at night. He also eats from it at night.', 'If you are hungry, just ask. I always carry too many apples.', 'Kuri! Sit! ...Good boy. ...No, that was not a carrot, that was my glove.'],
    greet: ['{name}! Back from the field? Have an apple!', 'Welcome back, {name}. Kuri missed you. Look at his tail!', '{name}! Help me sort the carrots before dinner?', 'Ah, {name}. Careful, Kuri is guarding the basket.'],
    win: ['A great harvest, {name}! Fruit for everyone!'], lose: ['Bad weather happens, {name}. We plant again tomorrow.'] },
  nils: { idle: ['Tofu sleeps on my blanket roll. I sleep next to it. On the snow.', 'My abacus never lies. It just hits hard.', 'Up north we sell warm things. Down here everyone wants cold milk.', 'The lantern on my pack has never gone out. Not once.', 'Tofu was a tiny snowball when I found him. Now he is a slightly bigger snowball.', 'I learned to swing in the snow-bat league. Our ball was a snowball.', 'Sit by the fire. Hands first, then feet. That is the northern way.', 'Red hat, red scarf, red mittens. Easy to find in a blizzard.'],
    greet: ['{name}! Come warm up by the fire!', 'Welcome back, {name}. Tofu kept your seat warm.', '{name}! Want to see my new swing?', 'Ah, {name}. Need a lantern? First one is free.'],
    win: ['A home run, {name}! Everyone home safe!'], lose: ['Snowstorms pass, {name}. Next time we win.'] },
  // Lu Bu (Peerless Warlord)
  lubu: { idle: ['Among men, there is me. Among horses, there is Red Hare.', 'This scar? A souvenir from the last man who called me second best.', 'Red Hare bit the stable boy again. He only likes me.', 'I sharpened my halberd. Then I sharpened it again. It is never sharp enough.', 'The dark follows me onto every field. Good. My enemies see less, I see enough.'],
    greet: ['{name}. Good. The mightiest warrior is ready when you are.', 'You came back, {name}. Point me at something worth fighting.', '{name}! Red Hare missed you. ...I did not. Maybe a little.'],
    win: ['Peerless, {name}. As always.'], lose: ['A loss? Then the next battle will be twice as fierce, {name}.'] },
  // STORY heroes (joined through Story mode): Sergeant Odo + Nell of Dowbrook
  odo: { idle: ['I polished my shield. The wheat shines now. Like home.', 'The chief says I snore. The chief also snores.', 'A guard never sleeps. ...He naps. Carefully.', 'I counted the tents twice. Everyone is here. Good.', 'This spear has chased forty-one monkeys. Forty-two with the one on the roof.'],
    greet: ['{name}! Sergeant Odo, reporting for camp duty!', 'Welcome back, {name}. The gate held. Mostly.', '{name}! Did any monkeys follow you home?'],
    win: ['For Dowbrook, and for {name}!'], lose: ['We regroup, {name}. The guard always comes back.'] },
  nell: { idle: ['I climbed the big tree by the tent. You can see everything from up there!', 'My slingshot has a name. It is Zing.', 'Grandpa says I talk too much. I say he listens too little.', 'I found three new shortcuts around the camp today!', 'Glowberries glow brighter when you are happy. Try it!'],
    greet: ['{name}! You are back! Want to see a shortcut?', 'Hi, {name}! I saved you a glowberry!', '{name}! Uncle Odo fell asleep on guard again!'],
    win: ['We did it, {name}! Picnic time!'], lose: ['That is okay, {name}. Next time I will find a better path!'] },
  oren: { idle: ['Silence is a prayer too. A very short one.', 'The beads help me count. Prayers, steps, bonks.', 'My beret? The feather is from a very rude goose.', 'The abbot said I was too quiet. Then he said I was too good at it.', 'A mallet is a prayer you can hold.', 'I fixed the monastery roof with this mallet. Then the monsters came.', 'The book on my belt? Prayers. And one recipe for soup.', 'Sit by the fire. Say nothing. It helps.'],
    greet: ['{name}. Welcome back. Quietly.', 'Ah, {name}. I said a short prayer for you.', '{name}! ...Sorry. Too loud.', 'You are back, {name}. The light kept watch.'],
    win: ['Well done, {name}. The light smiles.'], lose: ['Rest, {name}. Tomorrow we pray and try again.'] },
  aurel: { idle: ['My halo glows brighter when I am happy. It is glowing now!', 'I read one hymn every night. Sometimes two, if the monsters were loud.', 'The flail is gold-plated. The gold part is for luck.', 'I found a four-leaf clover today. That makes eleven this week.', 'The halo is warm. Birds like to sit in it. I let them.', 'Do you want a blessing? I have plenty. They are free.', 'My book has hymns, prayers and a pressed flower.', 'Luck is not cheating. Luck is the light winking at you.'],
    greet: ['{name}! The light brought you back!', 'Welcome back, {name}. My halo is extra shiny today.', '{name}! Want a blessing? It is free!', 'Ah, {name}. I just found a lucky clover for you.'],
    win: ['So lucky, {name}! The light is proud of us!'], lose: ['Luck comes back, {name}. It always does.'] },
  corin: { idle: ['This shell came from the end of the longest road. I keep it for luck.', 'Blisters are just stories your feet tell.', 'My staff-mace is also a walking stick. Mostly a mace.', 'I collect one shell from every road. My hat is getting heavy.', 'The capelet keeps the rain off. Mostly.', 'A good pilgrim never walks alone. That is why I joined you.', 'Wind at your back, road at your feet. That is a pilgrim blessing.', 'If you get stuck, I will get you unstuck. That is my whole job.'],
    greet: ['{name}! Back from the road?', 'Welcome back, {name}. Sit, rest your feet.', '{name}! I found a new shell. Want to see?', 'Ah, {name}. The wind said you would come.'],
    win: ['What a road, {name}! We made it together!'], lose: ['Every road has hills, {name}. We climb again.'] },
  celine: { idle: ['I pray at dawn and at dusk. In between I patch knees.', 'The wimple keeps the sun off. And the hair out of the bandages.', 'My mace is round so it bonks kindly.', 'Every dawn is a second chance. I try to give people one too.', 'Feathers keep falling from my sanctuary. I keep them in my book.', 'Drink water. Eat something warm. Then we fight.', 'The thread of light? It is just me refusing to let go.', 'I am not brave. I am just more scared of losing a friend.'],
    greet: ['{name}! Welcome back. Are you hurt?', 'There you are, {name}. Sit, I will check your scrapes.', '{name}, I saved you some warm tea.', 'Good morning, {name}. Or evening. Every hour is dawn somewhere.'],
    win: ['Everyone came home, {name}. That is the best victory.'], lose: ['We are hurt, {name}, but not broken. Dawn will come.'] },
  swordman: { idle: ['Swing, step, guard. Swing, step, guard. That is the whole lesson.', 'My sword is plain. I will make it famous.', 'Every great hero started as a swordman.', 'I practised on the training dummy again. It won. Again.', 'The hat keeps the sun out of my eyes. Very important for a swordman.', 'When I jump, I aim for the middle of the pack. That is the trick.', 'The rainbow glow? I do not know where it comes from. I just feel brave.', 'One day I will have a cape. A long one.'],
    greet: ['{name}! Ready for training?', 'Welcome back, {name}. I polished my sword.', '{name}! Watch my new slash!', 'Ah, {name}. Another day, another lesson.'],
    win: ['We did it, {name}! A real victory!'], lose: ['Lost this one, {name}. Back to the dummy.'] },
  thief: { idle: ['I only steal from monsters. Mostly.', 'Two knives, because one is never enough.', 'My lucky coin? I found it in a goblin. Do not ask where.', 'Rule one: always know where the exit is.', 'Neko keeps hiding the good stuff. I keep finding it.', 'A good thief is never seen. A great thief is never blamed.', 'Hit twice, run once. That is the whole style.', 'I am not lucky. I am prepared. Also lucky.'],
    greet: ['{name}! I did not take anything. Promise.', 'Welcome back, {name}. Your pockets are safe. For now.', '{name}! Want to see a coin trick?', 'Ah, {name}. I found something shiny for you.'],
    win: ['Clean job, {name}! Loot for everyone!'], lose: ['We got caught, {name}. Next time we sneak better.'] },
  magefire: { idle: ['I practise fireballs on the training dummy. It is mostly ash now.', 'My hat has a scorch mark. It is a badge of honour.', 'Rule one of fire magic: point the staff AWAY from your friends.', 'The orb glows brighter when I am angry. So it glows a lot.', 'Meteors are just big fireballs with ambition.', 'I can toast bread from three steps away. Useful skill.', 'The Frost mage says I am too loud. I say she is too quiet.', 'Every fire starts with one spark. Mine starts with ten.'],
    greet: ['{name}! Warm hands? I have spare fire.', 'Welcome back, {name}. Nothing is on fire. Yet.', '{name}! Watch my new fireball!', 'Ah, {name}. Sit by the fire. My fire.'],
    win: ['We won, {name}! Burning victory!'], lose: ['Our fire went out, {name}. We relight it tomorrow.'] },
  mageice: { idle: ['My tea is always iced. I do not even try.', 'Snowflakes are the most patient magic.', 'The hime cut keeps my ears warm. Sort of.', 'Ice does not rush. Neither do I.', 'The Flame mage keeps melting my practice targets.', 'A frozen monster is a polite monster.', 'I collect snowflakes in my book. They melt. I keep trying.', 'Cold hands, warm heart. That is what Mother said.'],
    greet: ['{name}. Welcome back. It is cool in here.', 'Ah, {name}. Want some iced tea?', '{name}! I made a snowflake for you.', 'You are back, {name}. Good. Stay calm.'],
    win: ['We won, {name}. Cool.'], lose: ['We melted, {name}. We freeze again tomorrow.'] },
  acograce: { idle: ['A bandage, a prayer and a mace. That is my whole kit.', 'Everyone walks faster when they feel blessed.', 'I polish this mace every night. It is very shiny.', 'One heal at a time, done right. That is my rule.', 'The best prayer is a full party coming home.', 'My robe is orange so you can find me in a crowd.', 'I hum marching songs when I am nervous.', 'Ask me for a heal any time. Even for paper cuts.'],
    greet: ['{name}! Welcome back! Any scrapes?', 'Ah, {name}. Sit down, I will check on you.', '{name}! Ready to march?', 'Good to see you, {name}. You look healthy!'],
    win: ['Everyone home, {name}! Blessed day!'], lose: ['We will heal up, {name}, and march again.'] },
  acoward: { idle: ['The bell is small but very loud. On purpose.', 'The wings on my headband are not real. Please stop asking.', 'Curses wash off like mud. You just need the right bell.', 'I ring the bell at dawn. The others are not happy about it.', 'A ward is just a promise you can see.', 'Poison, burns, stuns. I have seen them all. I wash them all.', 'Quiet is not shy. Quiet is listening.', 'The blue on my robe is for calm. Calm heals.'],
    greet: ['{name}. Welcome back. I heard you coming.', 'Ah, {name}. Any curses on you? Let me look.', '{name}! Ring, ring. Welcome.', 'You are safe, {name}. Sit and rest.'],
    win: ['Everyone safe, {name}. The bell is happy.'], lose: ['We fell, {name}. Tomorrow the ward holds.'] },
  archer: { idle: ['I count my arrows every night. Then I count them again.', 'The wind talks. You just have to listen.', 'A good shot is ninety parts patience, ten parts arrow.', 'The antlers are fake. The deer said I could borrow the idea.', 'I saved two rainbow arrows. They are for special days.', 'Eagles see far. I am working on it.', 'Fen shoots faster. I shoot further. We argue a lot.', 'If you hear a twang, duck. Just in case.'],
    greet: ['{name}! I saw you coming from far away.', 'Welcome back, {name}. My bow is restrung.', '{name}! Want to see a trick shot?', 'Ah, {name}. Quiet steps, please. The birds are nesting.'],
    win: ['Bullseye, {name}! We won!'], lose: ['We missed this time, {name}. Next shot hits.'] },
  merchant: { idle: ['A good merchant always carries a snack. And a spare snack.', 'My chihuahua is the best salesperson I have. Nobody says no to that face.', 'Everything has a price. Hugs are free, though.', 'I traded a goblin a spoon for this hammer. Best deal ever.', 'Drumsticks are the best potion. Do not tell the potion seller.', 'When I jump, coins fall out of my pockets. It is a feature.', 'The pup barks at everything bigger than it. So, everything.', 'Buy one, get one. Rule of the road.'],
    greet: ['{name}! Welcome to my shop! It is a backpack.', 'Ah, {name}. Drumstick? Fresh today.', '{name}! The pup missed you. Mostly the pup.', 'Back already, {name}? Special price for you.'],
    win: ['Big profit today, {name}! Coins for all!'], lose: ['A bad day for business, {name}. We reopen tomorrow.'] },
};
const GENERIC = { idle: ['What a night.', 'The fire feels nice.', 'Ready when you are!'], greet: ['Hi, {name}!'], talk: [], win: ['Hooray for {name}!'], lose: ['Next time, {name}!'] };
/** Hub lines + the hero data's own camp voice (HEROES[id].voice.camp[] idle lines, voice.greet wave line) + the camp
 *  talk lines (data/camp_talk: 'idle' chatter, 'talk' = the player clicked the hero: talk + greet lines). */
const POOLS = {};
function pool(heroId, kind) {
  const key = heroId + ':' + kind;
  if (POOLS[key]) return POOLS[key];
  if (kind === 'talk') {
    const L = campSolo(heroId, 'talk').concat(pool(heroId, 'greet'));
    return (POOLS[key] = L.length ? L : pool(heroId, 'greet'));
  }
  const base = (LINES[heroId] && LINES[heroId][kind]) || GENERIC[kind] || GENERIC.idle;
  const v = (HEROES[heroId] && HEROES[heroId].voice) || {};
  let extra = kind === 'idle' ? (Array.isArray(v.camp) ? v.camp : []) : kind === 'greet' && typeof v.greet === 'string' ? [v.greet] : [];
  const N = NPC_ROSTER[heroId];   // V8: a recruited Explore hero also says its Explore camp lines (data/explore_heroes.js)
  if (kind === 'idle' && N && N.hero && Array.isArray(N.camp)) extra = extra.concat(N.camp);
  if (kind === 'idle') extra = extra.concat(campSolo(heroId, 'idle'));
  return (POOLS[key] = base.concat(extra.filter((l) => l && !base.includes(l))));
}
export function lineFor(heroId, kind, name) {
  const L = pool(heroId, kind);
  return L[(Math.random() * L.length) | 0].replace(/\{name\}/g, name || 'friend');
}

// ------------------------------------------------------------------ actor
export class HubActor {
  constructor(heroId, x, y, opts = {}) {
    this.heroId = heroId; this.hero = heroInfo(heroId);
    this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.facing = opts.facing || 1;
    this.speed = (this.hero.speed || 250) * (opts.speedMul || 1);
    this.isPlayer = !!opts.player; this.name = opts.name || this.hero.name;
    this.moving = false; this.animT = Math.random() * 3; this.bob = Math.random() * 6;
    this.hop = 0; this.hopV = 0; this.sitting = false; this.act = null; this.bubble = null;
    this.dashT = 0; this.trail = []; this.flashT = 0;
    // NPC brain
    this.state = 'idle'; this.stateT = 1 + Math.random() * 3; this.target = null; this.seat = null; this.partner = null;
    this._emo = null; this.script = null;   // V5.1 emote bubble (game/emotes.js) + camp banter script (game/banter.js)
    this.chatN = 0; this.chatT = 0; this.waveCd = 3 + Math.random() * 6; this.swings = 0; this.lineCd = 4 + Math.random() * 8;
  }
  /**
   * Speech bubble. Unless `force`d, the line is skipped (returns false) while another actor sharing `peers` shows a
   * bubble close enough to overlap; a forced line silences those neighbours instead.
   */
  say(textStr, dur = 3.2, force = false) {
    const near = (o) => o !== this && o.bubble && o.bubble.t < o.bubble.dur - 0.2 && Math.abs(o.x - this.x) < 300 && Math.abs((o.y - o.hop) - (this.y - this.hop)) < 160;
    if (this.peers) {
      if (!force && this.peers.some(near)) return false;
      if (force) for (const o of this.peers) if (near(o)) o.bubble.t = Math.max(o.bubble.t, o.bubble.dur - 0.2);
    }
    this.bubble = { text: textStr, t: 0, dur };
    return true;
  }
  jump(v = 420) { if (this.hop <= 0.01) this.hopV = v; }
  startAttack(tx, ty) {
    if (this.act) return false;
    if (tx != null) this.facing = tx >= this.x ? 1 : -1;
    const w = this.hero.windup || {};
    this.act = { t: 0, wind: Math.max(0.06, (w.basic || 0.08) + 0.03), dur: 0.36, fired: false, tx, ty };
    return true;
  }
  /** Steer toward (tx, ty); returns true when arrived. */
  steer(tx, ty, dt, mul = 1, stop = 10) {
    const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
    if (d <= stop) { this.vx = 0; this.vy = 0; return true; }
    const sp = this.speed * mul;
    const step = Math.min(d, sp * dt);
    this.vx = (dx / d) * sp; this.vy = (dy / d) * sp;
    this.x += (dx / d) * step; this.y += (dy / d) * step;
    if (Math.abs(dx) > 4) this.facing = dx > 0 ? 1 : -1;
    return d - step <= stop;
  }
  update(dt) {
    this.animT += dt;
    if (this.hop > 0 || this.hopV > 0) { this.hopV -= 1500 * dt; this.hop = Math.max(0, this.hop + this.hopV * dt); if (this.hop <= 0) this.hopV = 0; }
    if (this.act) { this.act.t += dt; if (this.act.t >= this.act.dur) this.act = null; }
    if (this.bubble) { this.bubble.t += dt; if (this.bubble.t >= this.bubble.dur) this.bubble = null; }
    if (this._emo) tickEmote(this, dt);
    this.flashT = Math.max(0, this.flashT - dt);
    if (this.dashT > 0) {
      this.dashT -= dt;
      if (this.trail.length < 8 && Math.floor(this.dashT * 60) % 2 === 0) this.trail.push({ x: this.x, y: this.y, a: 0.5, f: this.facing });
    }
    for (const tr of this.trail) tr.a -= dt * 2.2;
    while (this.trail.length && this.trail[0].a <= 0) this.trail.shift();
  }
  frame() {
    if (this.act) return this.act.t < this.act.wind ? 2 : 3;
    if (this.sitting) return 0;   // 'sitting' = warming up at a fire spot (standing idle, full size)
    if (this.moving) return Math.floor(this.animT * 8) % 2;
    if (this.hop > 4) return 1;
    return 0;
  }
  draw(ctx, t) {
    const f = this.frame();
    // V10 Barley: his shiba Kuri trots after him around the camp (drawn behind / in front of him by depth)
    const kuri = this.hero && this.hero.companion && (this.hero.companion.type === 'shiba' || this.hero.companion.type === 'polarcub' || this.hero.companion.type === 'chihuahua') ? this._kuriStep(t) : null;   // + V10 Nils' polar cub Tofu
    if (kuri && kuri.y <= this.y) this._kuriDraw(ctx, kuri, t);
    for (const tr of this.trail) drawSprite(ctx, `heroes/${this.heroId}_1`, tr.x, tr.y, { h: HERO_H * heroDrawScale(this.heroId), flip: tr.f < 0, alpha: Math.max(0, tr.a) * 0.6, tint: this.hero.lightColor || '#fff', tintAlpha: 0.7 });
    drawShadow(ctx, this.x, this.y, 34 - Math.min(14, this.hop * 0.1), 11, 0.38);
    // never scale below 1: only a tiny breathing stretch (warming at the fire = slower, calmer breathing)
    let sy = 1, sx = 1, oy = 0;
    // smooth 60fps animation (src/core/anim.js): breathing idle, eased run cycle, attack synced to act.wind
    let F;
    if (this.act) F = animFrame(this.heroId, 'attack', this.act.t, { u: actionU('attack', { t: this.act.t, wind: this.act.wind, hold: this.act.dur - this.act.wind }) });
    else if (this.moving) F = animFrame(this.heroId, moveAction(this.heroId), this.animT, { noLean: true });
    else if (this.hop > 4) F = animFrame(this.heroId, 'dash', 0, { u: 0.3 });
    else F = animFrame(this.heroId, 'idle', t * (this.sitting ? 0.7 : 1) + this.bob);
    const rot = this.moving ? this.facing * 0.06 : 0;
    // BITMON (b001..b020, user 2026-11-17 "ให้เดิน 8 ทิศ"): while they walk they are drawn from their OWN direction set
    // (4 drawn views + their mirrors = 8 ways), so they really turn instead of only flipping left / right.
    const bdir = this.hero && this.hero.kitId === 'bitmon' && this.moving && !this.act
      ? bitmonWalkFrame(this.heroId, bitmonDirOf(Math.atan2(this.vy || 0, this.vx || 0)), Math.floor(this.animT * 9)) : null;
    if (bdir && assets.has(bdir)) {
      drawSprite(ctx, bdir, this.x, this.y + oy - this.hop, { h: HERO_H * heroDrawScale(this.heroId), sx, sy, rot: 0 });
    } else drawActor(ctx, this._rigSt || (this._rigSt = {}), this.heroId, { F, action: F.action, now: t, speed: this.moving ? Math.hypot(this.vx || 0, this.vy || 0) : 0 },
      this.x, this.y + oy - this.hop, { h: HERO_H * heroDrawScale(this.heroId), flip: this.facing < 0, sx, sy, rot, ghosts: false, flash: this.flashT > 0 ? this.flashT * 3 : 0 });
    // V5: Milo's bird Pip circles over his shoulder (pecks along when he trains on the dummy)
    if (this.hero && this.hero.pip) {
      const ph = t * 1.3 + this.bob, px = this.x - this.facing * 58 + Math.cos(ph) * 26, py = this.y + 4 + Math.sin(ph) * 8;
      const z = HERO_H * 0.86 + Math.sin(t * 3.2 + this.bob) * 8 + this.hop;
      const pf = this.act ? (this.act.t < this.act.wind ? 2 : 3) : this.moving ? 1 : 0;
      drawShadow(ctx, px, py, 14, 5, 0.18);
      drawPip(ctx, px, py - z + 34, 68, pf, this.act ? this.facing < 0 : Math.sin(ph) > 0 ? this.facing < 0 : this.facing > 0, t);
    }
    if (kuri && kuri.y > this.y) this._kuriDraw(ctx, kuri, t);
  }
  /** Kuri's camp follow step (spot behind Barley; trots when it falls behind, sits still otherwise). */
  _kuriStep(t) {
    const k = this._kuri || (this._kuri = { x: this.x - (this.facing || 1) * 60, y: this.y + 14, f: this.facing || 1, mv: false, wt: 0, t0: t });
    const dt = Math.min(0.05, Math.max(0, t - k.t0)); k.t0 = t;
    const gx = this.x - (this.facing || 1) * 60, gy = this.y + 14, dx = gx - k.x, dy = gy - k.y, d = Math.hypot(dx, dy);
    if (d > 12) {
      const sp = Math.min(d / Math.max(dt, 1e-3), d > 160 ? 520 : 300);
      k.x += (dx / d) * sp * dt; k.y += (dy / d) * sp * dt; k.mv = true; k.wt += dt;
      if (Math.abs(dx) > 4) k.f = dx > 0 ? 1 : -1;
    } else { k.mv = false; k.f = this.facing || k.f; }
    return k;
  }
  _kuriDraw(ctx, k, t) {
    const h = this.hero.companion.type === 'polarcub' ? 62 : 52, bob = k.mv ? Math.abs(Math.sin(k.wt * Math.PI * 9)) * 3 : 0;   // Tofu's canvas has headroom for his guard pose
    drawShadow(ctx, k.x, k.y, h * 0.5, h * 0.16, 0.3);
    if (this.hero.companion.type === 'chihuahua') drawPup(ctx, pupFor(this.hero.id), k.x, k.y - bob, 44, k.mv ? 1 + (Math.floor(k.wt * 9) % 2) : 0, k.f < 0);
    else if (this.hero.companion.type === 'polarcub') drawTofu(ctx, k.x, k.y - bob, h, k.mv ? 1 + (Math.floor(k.wt * 9) % 2) : 0, k.f < 0);
    else drawKuri(ctx, k.x, k.y - bob, h, k.mv ? 1 + (Math.floor(k.wt * 9) % 2) : 0, k.f < 0);
  }
  drawBubble(ctx) {
    const b = this.bubble;
    if (b) {
      const pop = Math.min(1, b.t / 0.15) * (b.t < 0.15 ? 1.08 : 1);
      const alpha = Math.min(1, (b.dur - b.t) / 0.3);
      speechBubble(ctx, b.text, this.x, this.y - HERO_H - 18 - this.hop, { size: 21, maxW: 280, pop: Math.max(0.2, pop), alpha });
    }
    // V5.1 emote: over the head's left side, pushed left of a speech bubble (which is centred over the actor)
    if (this._emo) drawEmote(ctx, this._emo, this.x - (b ? 178 : 72), this.y - HERO_H - (b ? 46 : 12) - this.hop, 1.05);
  }
}

// ------------------------------------------------------------------ NPC brain
/** hub = {player, npcs, dummyFree() -> bool, onSwing(npc), name, mood:'win'|'lose'|null} */
export function updateNpc(n, dt, hub) {
  if (hub.npcs && n === hub.npcs[0]) campTick(hub, dt);   // V5.1 emotes: once per frame
  n.waveCd -= dt; n.lineCd -= dt; n.stateT -= dt;
  const P = hub.player;
  const dP = P ? Math.hypot(P.x - n.x, P.y - n.y) : 9999;
  n.moving = false;
  // wave at the player
  if (P && dP < 175 && n.waveCd <= 0 && n.state !== 'chat' && !n.act) {
    n.facing = P.x >= n.x ? 1 : -1;
    if (n.say(lineFor(n.heroId, hub.mood && Math.random() < 0.6 ? hub.mood : 'greet', hub.name), 3)) {
      n.waveCd = 24 + Math.random() * 16;
      if (!n.sitting) n.jump(380);
    } else n.waveCd = 0.8 + Math.random() * 1.6;   // someone nearby is talking: wave a little later
    if (n.state === 'walk') { n.state = 'idle'; n.stateT = 1.6; }
  }
  switch (n.state) {
    case 'idle':
      if (n.lineCd <= 0 && Math.random() < dt * 0.25) { n.say(lineFor(n.heroId, 'idle', hub.name)); n.lineCd = 10 + Math.random() * 14; }
      if (Math.random() < dt * 0.3) n.facing = -n.facing;
      if (n.stateT <= 0) pickNext(n, hub);
      break;
    case 'walk':
      n.moving = true;
      if (n.steer(n.target.x, n.target.y, dt, 0.5, 12) || n.stateT <= 0) { n.moving = false; n.state = 'idle'; n.stateT = 1.5 + Math.random() * 3; }
      break;
    case 'toSeat': {
      n.moving = true;
      if (n.steer(n.seat.x, n.seat.y, dt, 0.5, 6)) {
        n.moving = false; n.sitting = true; n.facing = n.seat.face;   // no snap: stand where we arrived
        n.state = 'sit'; n.stateT = 9 + Math.random() * 12;
      } else if (n.stateT <= 0) { releaseSeat(n); n.state = 'idle'; n.stateT = 1; }
      break;
    }
    case 'sit':
      if (n.lineCd <= 0 && Math.random() < dt * 0.2) { n.say(lineFor(n.heroId, 'idle', hub.name)); n.lineCd = 12 + Math.random() * 14; }
      n.facing = n.seat ? n.seat.face : n.facing;
      if (n.stateT <= 0) { n.sitting = false; releaseSeat(n); n.state = 'idle'; n.stateT = 0.6; }
      break;
    case 'chat': {
      const o = n.partner;
      if (!o || o.partner !== n) { n.state = 'idle'; n.stateT = 1; n.partner = null; break; }
      if (n.leader && n.stateT < -(n.script ? 6 + n.script.length * 3.4 : 16)) { endChat(n); endChat(o); break; }   // camp talk convos run up to 5 lines
      const d = Math.hypot(o.x - n.x, o.y - n.y);
      if (n.leader && d > 120) { n.moving = true; n.steer(o.x + (n.x < o.x ? -100 : 100), o.y, dt, 0.5, 6); break; }
      n.facing = o.x >= n.x ? 1 : -1;
      n.chatT -= dt;
      if (n.leader && n.chatT <= 0) {
        // V5.1 banter: a short scripted exchange (duo lines / opener + reply) with emotes
        if (!n.script) n.script = campScript(n.heroId, o.heroId, (id) => lineFor(id, 'idle', hub.name));
        const st = n.script[n.chatN];
        if (!st) { endChat(n); endChat(o); break; }
        const sp = st.who ? o : n;
        if (st.line && !sp.say(st.line, 2.6)) { n.chatT = 0.6; break; }   // a neighbour is talking: try again shortly
        if (st.emo) emote(null, sp, st.emo, { quiet: !!st.line });
        if (Math.random() < 0.3) sp.jump(260);
        n.chatN++; n.chatT = st.line ? 2.8 : 1.3;
      }
      break;
    }
    case 'train': {
      const side = n.trainSide || -1;
      const sx = DUMMY.x + side * 118, sy = DUMMY.y + 4;
      if (!n.atDummy) {
        n.moving = true;
        if (n.steer(sx, sy, dt, 0.55, 8)) { n.atDummy = true; n.stateT = 0.4; }
        else if (n.stateT <= -10) { n.state = 'idle'; n.stateT = 1; }
        break;
      }
      n.facing = DUMMY.x >= n.x ? 1 : -1;
      if (n.stateT <= 0 && !n.act) {
        if (n.swings <= 0 || !hub.dummyFree(n)) { n.state = 'idle'; n.stateT = 2; n.atDummy = false; if (Math.random() < 0.5) n.say(lineFor(n.heroId, 'idle', hub.name), 2.4); break; }
        n.startAttack(DUMMY.x, DUMMY.y - 60); n.swings--; n.stateT = 0.55 + Math.random() * 0.4;
      }
      break;
    }
    default: n.state = 'idle'; n.stateT = 1;
  }
  if (!n.sitting) clampWalk(n, 20);
}

function endChat(n) { n.state = 'idle'; n.stateT = 2 + Math.random() * 2; n.partner = null; n.leader = false; n.script = null; }

// ------------------------------------------------------------------ V5.1 camp emotes
const CAMP = { t: 0, emoT: 5, reactT: 0 };
const pickOne = (L) => (L && L.length ? L[(Math.random() * L.length) | 0] : null);
/** Player emote hotkeys (any device) + NPC answers + the odd idle NPC emote. Called once per frame. */
function campTick(hub, dt) {
  CAMP.t += dt;
  const P = hub.player;
  if (P) {
    for (const dev of input.connected()) {
      const i = input.emotePressed(dev);
      if (i < 0 || (P._emoCd || 0) > CAMP.t) continue;
      P._emoCd = CAMP.t + 0.45;
      const id = EMOTE_KEYS[i];
      emote(null, P, id);
      const near = hub.npcs.filter((o) => Math.abs(o.x - P.x) < 460 && Math.abs(o.y - P.y) < 260).sort((a, b) => Math.abs(a.x - P.x) - Math.abs(b.x - P.x));
      near.slice(0, 3).forEach((o, k) => {
        if (Math.random() > [0.8, 0.5, 0.3][k]) return;
        emote(null, o, replyEmote(id), { delay: 0.35 + k * 0.3 + Math.random() * 0.35, quiet: true });
        if (o.state !== 'chat' && !o.sitting) o.facing = P.x >= o.x ? 1 : -1;
        if (k === 0 && CAMP.t > CAMP.reactT && Math.random() < 0.35) {
          const line = reactLine(id);
          if (line && o.say(line, 2.2)) { CAMP.reactT = CAMP.t + 5; if (!o.sitting) o.jump(300); }
        }
      });
      break;
    }
  }
  CAMP.emoT -= dt;
  if (CAMP.emoT <= 0) {
    CAMP.emoT = 5 + Math.random() * 5;
    const c = hub.npcs.filter((o) => !o._emo && !o.bubble && o.state !== 'chat');
    const o = pickOne(c);
    if (o) emote(null, o, pickOne(HERO_EMO[o.heroId]) || 'happy', { quiet: true });
  }
}
function releaseSeat(n) { if (n.seat) { n.seat.by = null; n.seat = null; } }

function pickNext(n, hub) {
  const r = Math.random();
  const freeSeats = SEATS.filter((s) => !s.by);
  if (r < 0.3 && freeSeats.length) {
    const s = freeSeats[(Math.random() * freeSeats.length) | 0];
    s.by = n; n.seat = s; n.state = 'toSeat'; n.stateT = 12; return;
  }
  if (r < 0.52) {
    const cands = hub.npcs.filter((o) => o !== n && (o.state === 'idle' || o.state === 'walk') && !o.partner && !o.sitting);
    if (cands.length) {
      const pals = cands.filter((c) => hasConvo(n.heroId, c.heroId));   // camp talk: heroes with a conversation seek each other out
      const o = pals.length && Math.random() < 0.75 ? pals[(Math.random() * pals.length) | 0] : cands[(Math.random() * cands.length) | 0];
      n.partner = o; o.partner = n; n.leader = true; o.leader = false;
      n.state = 'chat'; o.state = 'chat'; n.chatN = 0; n.chatT = 0.8; o.chatT = 99; o.moving = false; o.vx = o.vy = 0; n.stateT = 0;
      return;
    }
  }
  if (r < 0.64 && hub.dummyFree(n)) {
    n.state = 'train'; n.atDummy = false; n.swings = 3 + ((Math.random() * 3) | 0); n.stateT = 0; n.trainSide = Math.random() < 0.5 ? -1 : 1; return;
  }
  n.state = 'walk'; n.target = randomPoint(); n.stateT = 9;
}

/** Spread the NPCs over the camp at the start: some warming up at the fire spots, the rest standing around. */
export function placeNpcs(npcs, profile = null) {
  for (const s of SEATS) s.by = null;
  // V5.1: locked heroes (Battle Pass) are not camp NPCs until unlocked; also drop them from the shared bubble peers
  for (let i = npcs.length - 1; i >= 0; i--) {
    if (!campHeroLocked(npcs[i].heroId, profile)) continue;
    const [n] = npcs.splice(i, 1);
    const peers = n.peers;
    if (peers) { const j = peers.indexOf(n); if (j >= 0) peers.splice(j, 1); }
  }
  npcs.forEach((n, i) => {
    if (i < 3) {
      const s = SEATS[[0, 3, 5][i]];
      s.by = n; n.seat = s; n.x = s.x; n.y = s.y; n.sitting = true; n.facing = s.face; n.state = 'sit'; n.stateT = 4 + Math.random() * 10;
    } else {
      const p = randomPoint();
      n.x = p.x; n.y = p.y; n.state = 'idle'; n.stateT = 0.5 + Math.random() * 3; n.facing = p.x < FIRE.x ? 1 : -1;
    }
  });
}

/** Gentle separation so actors do not stack on each other. */
export function separate(actors) {
  for (let i = 0; i < actors.length; i++) {
    const a = actors[i];
    if (a.sitting) continue;
    for (let j = i + 1; j < actors.length; j++) {
      const b = actors[j];
      if (b.sitting) continue;
      const dx = b.x - a.x, dy = (b.y - a.y) * 1.5, d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 52) {
        const push = (52 - d) * 0.5, ux = dx / d, uy = dy / d / 1.5;
        if (!a.isPlayer) { a.x -= ux * push * 0.5; a.y -= uy * push * 0.5; }
        if (!b.isPlayer) { b.x += ux * push * 0.5; b.y += uy * push * 0.5; }
      }
    }
  }
}

export { clamp, glow };
