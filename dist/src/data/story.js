// Dialogue scripts (GDD §10, V2 §4) for the visual-novel dialogue scene.
// A line is {who:'oswin'|'narrator', text} or {who:'hero', text:{bram, mira, ...}}: a 'hero' line is spoken by the
// next party member in turn (so every present hero gets lines, absent ones are skipped).
// Optional per line: fx:'jump'|'shake' (speaker animation). Script: {bg, music, dark, focus:[u,v,zoom] (pan the
// background toward a point of the art), sunrise, chapter, subtitle, lines}.
// Voices: Bram brave & dumb, Mira bookish & sarcastic, Fen hyper & fast, Rosa sleepy & kind, Yuki cool & blunt,
// Gus loud & musical, Brakka loud, proud & big-hearted (talks about himself as "Brakka"), Lisa (id sera) vain, dramatic &
// kind, Garrick disciplined & dry ("Reloading!"), Sora calm, dreamy & poetic (soft one-liners about stars, moon & night
// sky), V5: Thorgar gruff boom-loving dwarf ("me beard"), Rei terse masked assassin, Milo cheerful haggling merchant (talks
// to his bird Pip). resolveScript(id, heroIds) -> flat [{who, name, portrait, side, text, color, fx}].
// V2: the act biomes are random, so run.js calls prepareStory(run.biomes, {bg, focus}) which rebuilds STORY.intro /
// act2 / act3 for the run; actScriptId(act, biome, prevBiome) registers + returns a per-act script id.
import { HEROES } from './heroes.js';
import { say as speak } from '../core/i18n.js';

/** Story dialogue scene on/off. false = every story beat (run intro, act transitions, victory, defeat) skips straight
 *  to its `next` scene with the same nextParams (the dialogue scene itself has no side effects). Set true to restore.
 *  ?scene=dialogue debug previews still open it (force). */
export const STORY_DIALOGUE_ENABLED = false;
/** Open a story dialogue (params {script, next, nextParams, force}) or, while disabled, go straight to `next`. */
export function playStory(game, params = {}, transition = 'fade') {
  if (STORY_DIALOGUE_ENABLED || params.force) { game.goto('dialogue', params, transition); return true; }
  game.goto(params.next || 'map', params.nextParams || {}, transition);
  return false;
}

export const SPEAKERS = {
  oswin: { name: 'Father Oswin', portrait: 'ui/npc_elder', side: 'left', color: '#e6d4ab', pitch: 0.8 },
  narrator: { name: '', portrait: null, side: 'center', color: '#e6d4ab', pitch: 1 },
};
/** Typewriter "voice" pitch per hero. */
export const VOICE_PITCH = { bram: 0.9, mira: 1.25, fen: 1.45, rosa: 1.1, yuki: 1.15, gus: 0.8, brakka: 0.72, sera: 1.3, garrick: 0.98, sora: 1.05, thorgar: 0.78, rei: 1.0, milo: 1.2, liubei: 0.95, guanyu: 0.82, zhangfei: 0.7, zhaoyun: 1.05, zhugeliang: 1.08, machao: 0.98, lubu: 0.86, pangtong: 1.02, huangzhong: 0.84, sumi: 1.12, solenne: 1.3, invo: 1.22, zenvoker: 1.0, brynn: 1.28, raija: 1.32, ayame: 1.18, tobin: 1.12, barley: 1.08, nils: 1.14, odo: 0.84, nell: 1.4, oren: 1.08, aurel: 1.2, corin: 1.1, celine: 1.22, swordman: 1.12, thief: 1.18, magefire: 1.08, mageice: 1.2, acograce: 1.14, acoward: 1.22, archer: 1.12, merchant: 1.1 };

const BIOME_NAMES = { forest: 'Whisperwood', castle: 'Ruined Castle', snow: 'Frostfang Peaks', desert: 'Sunscorch Dunes', volcano: 'Cinder Forge',
  mire: 'Gloomfen Marsh', sky: 'Skyreach Ruins', crystal: 'Glimmerdeep Caverns', rift: 'Eclipse Rift' };

// ------------------------------------------------------------------ prologue (village)
const PROLOGUE = [
  { who: 'narrator', text: 'Three nights ago, an eclipse tore a hole in the sky over the kingdom of Solmere.' },
  { who: 'oswin', text: 'Ah, there you are! Come in, come in. Mind the goat.' },
  { who: 'oswin', text: 'Since the eclipse, day and night spin like a drunk weathervane, and monsters crawl out of every shadow.' },
  { who: 'hero', text: {
    bram: 'Monsters? Great! I have been practicing my heroic pose all week.',
    mira: 'Day and night changing at random is astronomically impossible. I checked. Twice.',
    fen: 'Day, night, day, night! I already ran around the whole kingdom twice trying to keep up!',
    rosa: 'Oh... so that is why I keep waking up at the wrong time.',
    yuki: 'More night. Honestly? An improvement.',
    gus: 'DAY! NIGHT! DAY! THAT IS A BALLAD IN THREE VERSES!',
    brakka: 'Monsters in every shadow? Brakka has been waiting all week for this!',
    sera: 'No proper sunlight? Then who will admire my hair? Unacceptable.',
    garrick: 'Visibility poor. Morale poorer. Understood, Father.',
    sora: 'Even the stars look confused. One waved at me at noon.',
    thorgar: 'Monsters in every shadow? Good. My cannon has been bored for weeks.',
    rei: 'Shadows are where I work. Now they are crowded.',
    milo: 'Day, night, day... my shop hours are a disaster!',
    guanyu: 'Monsters in every shadow? Then my blade will walk through every shadow.',
    zhangfei: 'MONSTERS?! HAHA! Point me at them and stand back!',
    liubei: 'Monsters in every shadow, and the villagers caught in between? Then we stand between them.' } },
  { who: 'oswin', text: 'Only the old **war flags** keep the dark at bay. **Capture** one, and its light drives the monsters back at once.' },
  { who: 'hero', text: {
    bram: 'Grab the flag. Hit the monsters. Grab another flag. ...What was the first one again?',
    mira: 'Hold the flag, stand in the light. Truly groundbreaking strategy, Father.',
    fen: 'Capture the flag?! I am the village champion of capture the flag!',
    rosa: 'Holding a flag I can do. I could even nap under one.',
    yuki: 'Plant the flag. Freeze everything else. Fine.',
    gus: 'FLAGS! COLOURS! A MARCHING SONG! Somebody fetch my lute! ...Oh. It is on my back.',
    brakka: 'Brakka loves flags! Brakka will plant them so deep nobody can pull them out!',
    sera: 'Colourful flags? Finally, a fashionable way to save the world.',
    garrick: 'Take the ground, raise the colours, hold the line. Standard procedure.',
    sora: 'A flag of light. Like a small star someone planted on purpose.',
    thorgar: 'Plant a flag, hold the ground. Dwarves have done that for a thousand years.',
    rei: 'Take the flag. Quietly. Understood.',
    milo: 'Free light? No fee? Father, you are terrible at business.',
    guanyu: 'A flag is a promise to the people. I will guard it as I guard my word.',
    zhangfei: 'Grab the flag, smash the monsters. Simple! I like simple!',
    liubei: 'A banner that shelters everyone beneath it. Father, that is the finest kind of banner.' } },
  { who: 'oswin', text: 'Out in the dark at night your **courage** drains away. Lose it all and you lose your mind. Trust me. Ask the goat.', fx: 'shake' },
  { who: 'hero', fx: 'jump', text: {
    bram: 'The goat seems perfectly fine to me!',
    mira: 'That explains so much about the goat.',
    fen: 'Hi goat! Bye goat!',
    rosa: 'Poor goat... can I pet him?',
    yuki: 'The goat is staring at me.',
    gus: 'OH GOAT OF MADNESS, HEAR MY SONG!',
    brakka: 'Brakka likes this goat. Brakka will call him Brakka Junior.',
    sera: 'He is staring at my hair. The goat has taste.',
    garrick: 'The goat appears combat-ready.',
    sora: 'That goat has galaxies in his eyes. ...Or hay. Probably hay.',
    thorgar: 'That goat has a better beard than half my clan.',
    rei: 'The goat has been watching me. I respect that.',
    milo: 'How much for the goat? Pip, stop pecking it.',
    guanyu: 'Fear is a foe like any other. I have never yielded to a foe.',
    zhangfei: 'Courage? I have plenty! It comes in a gourd!',
    liubei: 'Courage is easier to keep when you share it. Even the goat seems to know that.' } },
];

// ------------------------------------------------------------------ per-biome act intros
// lead1 = Oswin names the place (act I), lead2 = same for act II, heroA = first reaction, danger = what lives there,
// heroB = reaction to the danger, tip = parting advice (act II), after = narrator line once its boss falls.
const BIOME_STORY = {
  forest: {
    lead1: 'The trouble started in the **Whisperwood**. Goblins, mushrooms, and worse. Find the source, little lights!',
    lead2: 'They fled from the **Whisperwood**. The goblins have dug in there, and the trees have started whispering back.',
    heroA: {
      bram: 'A forest! I am excellent at trees. I have walked into several.',
      mira: 'Whispering trees. Lovely. I left my book on botanical hauntings at home.',
      fen: 'Trees are just very slow people! I can outrun them!',
      rosa: 'Soft moss, shady trees... a nap paradise. Focus, Rosa. Focus.',
      yuki: 'Leaves. Goblins. Fine.',
      gus: 'THE FOREST HAS SUCH WONDERFUL ACOUSTICS!',
      brakka: 'Goblins! Brakka has fought goblins since Brakka was this tall. ...Brakka was always this tall. Ha!',
      sera: 'Mud. Moss. Leaves in my hair. The things I endure for heroism.',
      garrick: 'Dense cover, poor sightlines. Noted. Powder is dry.',
      sora: 'So many leaves. The stars will have to peek through.',
      thorgar: 'Trees, trees and more trees. Not one decent rock to stand on.',
      rei: 'Thick woods. Good for ambushes. Ours.',
      milo: 'Whisperwood mushrooms sell for a fortune! The non-exploding ones.',
      guanyu: 'A quiet forest hides many blades. Keep your eyes open.',
      zhangfei: 'Trees that whisper? I will shout back! LOUDER!',
      liubei: 'Whispering trees... my mother used to say the forest remembers every kindness.' },
    danger: 'Goblins raid by day, **mushrooms explode** by night, and Grubnak the Goblin King rules them all.',
    heroB: {
      bram: 'Exploding mushrooms? I will not eat any. Probably.',
      mira: 'Explosive fungi. Do not touch them. Do not lick them, Bram.',
      fen: 'Boom-shrooms! I will dodge every single one!',
      rosa: 'I will keep everyone patched up. Mind the mushrooms, dears.',
      yuki: 'Frozen mushrooms do not explode. I checked.',
      gus: 'MUSHROOMS GO BOOM, AND SO DOES MY DRUM!',
      brakka: 'Brakka will smash them before they go boom! ...Or after. After is also good.',
      sera: 'Goblins and mushrooms. Leave this to me, darlings. I will make it beautiful.',
      garrick: 'A goblin king. Then we take the head of the column first.',
      sora: 'Exploding mushrooms... like tiny shooting stars. Please do not wish on them.',
      thorgar: 'Exploding mushrooms? Finally, a forest that speaks my language.',
      rei: 'A king guarded by goblins. He will not see me coming.',
      milo: 'Goblins steal everything. Pip, guard the backpack!',
      guanyu: 'A king who rules by fear has no loyal men. His court will scatter.',
      zhangfei: 'A goblin king? I will knock his crown into next week!',
      liubei: 'A goblin king who rules by fear. I have met his kind before. They always fall.' },
    tip: 'Keep a flag close. Goblins hate a well-lit clearing.',
    after: 'Grubnak the Goblin King lies flat on his royal behind. The Whisperwood breathes again.',
  },
  castle: {
    lead1: 'The trouble started in the **Ruined Castle** of Duke Rattlebones. The dead do not stay down there anymore.',
    lead2: 'They came from the **Ruined Castle** of Duke Rattlebones. The dead do not stay down there anymore.',
    heroA: {
      bram: 'Skeletons! Finally, enemies with no squishy bits.',
      mira: 'Undead nobility. Imagine the paperwork.',
      fen: 'Bones are fast? I am faster!',
      rosa: 'I will bring extra light... and a pillow.',
      yuki: 'Bones shatter nicely in the cold.',
      gus: 'BONES! THE PERCUSSION SECTION HAS ARRIVED!',
      brakka: 'Bones! Brakka will make a very nice necklace.',
      sera: 'A castle! Finally, a setting worthy of me. Shame about the skeletons.',
      garrick: 'Old walls, narrow halls. A fine place for a firing line.',
      sora: 'Old towers were built to watch the stars. These ones forgot how.',
      thorgar: 'Fine dwarven-style stonework, ruined by humans. Typical.',
      rei: 'Old castles have secret passages. I know most of them.',
      milo: 'Old castles mean old treasure. Purely for historical research, of course.',
      guanyu: 'Old walls, old ghosts. They will learn the Green Dragon is older still.',
      zhangfei: 'Skeletons! Bones break so nicely! HAHA!',
      liubei: 'A ruined castle. Once, people lived and laughed here. Let us give it back to them.' },
    danger: 'Skeleton archers line the walls, and the **Cursed Knight** still guards the halls for his Duke.',
    heroB: {
      bram: 'A knight! I will challenge him to a duel. Of strength. Or staring.',
      mira: 'A cursed knight. I suppose the curse is the paperwork.',
      fen: 'Armour is heavy! Heavy is slow! Slow is easy!',
      rosa: 'Poor knight... maybe he just needs a good long rest.',
      yuki: 'Armour cracks in the cold.',
      gus: 'A KNIGHT IN SHINING ARMOUR! I SHALL WRITE HIM A TRAGEDY!',
      brakka: 'Big knight, big axe. Fair fight!',
      sera: 'If he touches my hair, I will melt that armour into a teapot.',
      garrick: 'Plate stops a sword. It does not stop a musket ball.',
      sora: 'Even a cursed knight deserves a quiet night under the stars. After we win.',
      thorgar: 'Armour? Ha! My cannonballs open armour like a tin of beans.',
      rei: 'Every armour has a gap. I will find it.',
      milo: 'Skeleton archers... do they at least pay for their arrows?',
      guanyu: 'A knight in armour? Then let us see whose discipline is stronger.',
      zhangfei: 'A tin can knight? My spear opens tin cans!',
      liubei: 'Armour and arrows will not stop us. A united heart is the strongest shield.' },
    tip: 'Keep the flags flying. Skeletons hate a well-lit room. So do I, frankly, but I am old.',
    after: 'Duke Rattlebones has crumbled to dust. Some of the dust is still complaining.',
  },
  snow: {
    lead1: 'The trouble started up in **Frostfang Peaks**. The snow howls, and something big is howling with it.',
    lead2: 'They came down from **Frostfang Peaks**. The whole mountain howls, and something big is howling with it.',
    heroA: {
      bram: 'Snow! I will build the greatest snowman in history. After the monsters.',
      mira: 'Frostbite, avalanches, hypothermia. I made a list. It is long.',
      fen: 'Ice is just floor that runs for you! Wheee!',
      rosa: 'So cold... can I bring a blanket? Two blankets?',
      yuki: 'Finally. Home weather.',
      gus: 'MY LUTE STRINGS ARE FREEZING! I WILL SING TWICE AS LOUD TO COMPENSATE!',
      brakka: 'Cold? Orcs do not get cold. Brakka is just... shivering with excitement.',
      sera: 'Snow? Do not worry, darlings. I am the warmest thing on this mountain.',
      garrick: 'Cold powder misfires. I will keep it under my coat.',
      sora: 'The air is thin and the stars are close. I could almost pocket one.',
      thorgar: 'Mountains! Now this is proper dwarf country.',
      rei: 'Snow shows footprints. I will walk on the wind.',
      milo: 'I brought warm scarves! Ten silver each. Friends and family discount!',
      guanyu: 'Cold wind, steady hands. A general does not shiver.',
      zhangfei: 'Cold! Good thing I brought my warm drink!',
      liubei: 'Cold peaks. Keep each other warm, friends. Nobody walks alone up here.' },
    danger: 'Frost wolves hunt in packs, and **Bjornak the Yeti King** rules the summit. Their ice **chills** you to the bone.',
    heroB: {
      bram: 'A Yeti King? Does he have a yeti crown? I want the crown.',
      mira: 'Chilled means slow, and slow means eaten. Do try not to freeze, everyone.',
      fen: 'Chill slows me down?! Unacceptable! I will just run faster to stay warm!',
      rosa: 'I will warm everyone up with a big group hug. It is mandatory.',
      yuki: 'Ice does not bother me. I bother ice.',
      gus: 'A HOWLING YETI! FINALLY, A DUET PARTNER!',
      brakka: 'Brakka will wrestle the Yeti King! Winner keeps the fur coat!',
      sera: 'Ice monsters? How deliciously meltable.',
      garrick: 'Wolves in packs. Drop the leader and the rest scatter. Reloading!',
      sora: 'A Yeti King under the moon. How poetic. How furry.',
      thorgar: 'A Yeti King? I will trim his beard with a cannonball.',
      rei: 'Wolves hunt by smell. They will not smell me.',
      milo: 'Yeti fur coats would sell so well... no, Pip, we are not skinning royalty.',
      guanyu: 'A king of beasts. I have crossed five passes and slain six generals. One more king changes nothing.',
      zhangfei: 'A Yeti King? I will wrestle him! Winner keeps the fur!',
      liubei: 'A Yeti King and his wolves... even a king of beasts must answer to justice.' },
    tip: 'At night the cold bites harder. Stay close to a captured **flag** and its warmth.',
    after: 'Bjornak the Yeti King topples into a snowdrift with a mighty, sulky "whumpf".',
  },
  desert: {
    lead1: 'The trouble started out in the **Sunscorch Dunes**. The sand moves on its own, and the old tombs stand open.',
    lead2: 'They came across the **Sunscorch Dunes**. The sand moves on its own, and the old tombs stand open.',
    heroA: {
      bram: 'Sand! It gets everywhere. I am already full of it.',
      mira: 'Ancient tombs! Hieroglyphs! Curses! ...This is the best day of my life.',
      fen: 'Hot sand means you have to run faster! I was born for this!',
      rosa: 'A warm sunny beach... with no sea. And scorpions. Hmm.',
      yuki: 'Too hot. I am leaving. ...Fine. I am staying.',
      gus: 'THE DESERT! WHERE EVERY ECHO IS A STANDING OVATION!',
      brakka: 'Brakka loves the desert! Big sky, big sun, big things to fight!',
      sera: 'Sunshine, warmth, golden sand to match my hair. Finally, a stage worthy of me.',
      garrick: 'Open ground. Clear sightlines. My kind of battlefield.',
      sora: 'Desert nights have the clearest stars. I will survive the days for them.',
      thorgar: 'Sand in me beard, sand in me barrel. I hate this place already.',
      rei: 'Hot. Bright. Nowhere to hide. ...I will manage.',
      milo: 'Open tombs? I mean... somebody should catalogue the treasures. Safely.',
      guanyu: 'Endless dunes. Ration your water and your strength.',
      zhangfei: 'So hot! My sake is getting warm! ...Actually, I like it warm.',
      liubei: 'Endless sand. Share your water, friends. That is how caravans survive.' },
    danger: 'Mummies shamble from the tombs, worms lurk under the sand, and **Sekhara the Scorpion Queen** guards her nest.',
    heroB: {
      bram: 'Worms that hide under the sand? Cowards! Come up and fight!',
      mira: 'Mummies burn rather well, historically speaking. I am merely noting it.',
      fen: 'If the ground starts shaking, I am already gone!',
      rosa: 'Poison? Do not worry. I packed antidotes. And snacks.',
      yuki: 'Poison is just warm venom. I can freeze that.',
      gus: 'A QUEEN! SHE SHALL HAVE A ROYAL SERENADE!',
      brakka: 'Scorpion Queen? Then Brakka will be the Scorpion King!',
      sera: 'Mummies? All that dry old linen? Oh, this will be gorgeous.',
      garrick: 'Watch the sand for ripples. Shoot whatever comes up.',
      sora: 'The Scorpion Queen has a constellation too. She is much less bitey up there.',
      thorgar: 'Worms under the sand? Then I will blast the sand.',
      rei: 'A queen with a stinger. Strike first. Strike twice.',
      milo: 'Mummy wrappings are basically free bandages. Just saying.',
      guanyu: 'Things that strike from below. Watch the sand, not the sky.',
      zhangfei: 'Hiding under the sand?! Come out and face Zhang Fei!',
      liubei: 'Worms, stingers and the restless dead. Stay close and guard each other.' },
    tip: 'There is no shade out there. Plant a **flag** and hold it, and the dunes will remember who owns them.',
    after: 'Sekhara the Scorpion Queen sinks beneath the dunes, still clacking her claws in protest.',
  },
  volcano: {
    lead1: 'The trouble started deep in the **Cinder Forge**. The old mountain smithy burns again, and nobody lit it.',
    lead2: 'They fled from the **Cinder Forge**. The old mountain smithy is burning again, and nobody lit it.',
    heroA: {
      bram: 'A volcano! I will not touch the lava. Again.',
      mira: 'Molten rock, toxic fumes, unstable ground. I hate it here already.',
      fen: 'The floor is lava! Literally! Best game ever!',
      rosa: 'It is so warm... no, no, I cannot nap next to a volcano.',
      yuki: 'I will be melting. Quietly.',
      gus: 'THE BELLOWS OF THE FORGE SHALL BE MY BACKING BAND!',
      brakka: 'A forge! Brakka\'s axe was born in a forge like this. Smells like home!',
      sera: 'Fire everywhere, and still I am the hottest thing here. Naturally.',
      garrick: 'Heat swells the barrel. I will fire slower and hit harder.',
      sora: 'Ash hides the stars here. I will just have to shine a little brighter.',
      thorgar: 'A forge! The heart of the mountain! I feel right at home.',
      rei: 'Smoke everywhere. Easy to vanish. Hard to breathe.',
      milo: 'Fire-forged steel sells for triple! I am taking notes.',
      guanyu: 'A fire mountain. The Green Dragon was forged in a flame like this.',
      zhangfei: 'A mountain of fire! Perfect for roasting meat!',
      liubei: 'A forge in a mountain of fire. My swords were born in a place like this.' },
    danger: 'Fire imps, magma slimes, and **Pyrax the Cinder Drake** himself. Mind the **burning ground** and falling rocks.',
    heroB: {
      bram: 'A dragon! I have always wanted to punch a dragon!',
      mira: 'A drake, technically. Smaller wings, same incineration.',
      fen: 'If it breathes fire, I will be running long before that!',
      rosa: 'I will heal the burns. Please try not to collect too many.',
      yuki: 'Lava turns to stone when it freezes. Good to know.',
      gus: 'A DRAGON! THE GREATEST VERSE OF ALL!',
      brakka: 'Brakka has always wanted to fight a dragon. Today is a good day!',
      sera: 'A fire drake? Darling, I practically invented fire. The fashionable kind.',
      garrick: 'Large target. Hard to miss. Reloading!',
      sora: 'A dragon with fire in its belly. Stars burn hotter, but they keep a polite distance.',
      thorgar: 'A dragon! Biggest target I ever saw. Load the big shells!',
      rei: 'Even dragons sleep. Even dragons bleed.',
      milo: 'Dragons hoard gold. I am just saying, a small finder fee...',
      guanyu: 'A dragon? Then let two dragons meet. Only one leaves.',
      zhangfei: 'A DRAGON! Second brother, this one is mine!',
      liubei: 'A dragon! Then we face it as the Peach Garden brothers would: side by side.' },
    tip: 'Keep your **flags** standing. Their light is the one fire in that forge that is on our side.',
    after: 'Pyrax the Cinder Drake crashes into his own forge. The mountain finally stops grumbling.',
  },
  // ---- V3 (GDD_V3 §10)
  mire: {
    lead1: 'The trouble started down in **Gloomfen Marsh**. The fog never lifts, and the frogs have started croaking in rhythm.',
    lead2: 'They came squelching out of **Gloomfen Marsh**. The fog never lifts there, and the frogs croak in rhythm now.',
    heroA: {
      bram: 'A swamp! I love mud. Mud loves me. We are very close.',
      mira: 'Stagnant water, leeches, fungal spores. I brought notes on all three. And a nose peg.',
      fen: 'Boardwalks! Planks are just tiny racetracks over water!',
      rosa: 'Damp, warm and foggy... the perfect place for a nap. Wait. No. Leeches.',
      yuki: 'I could freeze the whole bog. Then we walk across. Simple.',
      gus: 'FROGS! THE FINEST CHOIR IN ALL OF SOLMERE! I SHALL CONDUCT THEM!',
      brakka: 'Brakka grew up in a swamp! ...Different swamp. Same smell. Ha!',
      sera: 'Mud. On my boots. On my cloak. On my HAIR. This is a tragedy.',
      garrick: 'Wet powder is useless powder. Keep it high and dry, everyone.',
      sora: 'The fog swallowed the moon. I would like it back, please.',
      thorgar: 'Marsh water and black powder. Worst marriage in history.',
      rei: 'Fog is a friend. It hides everything. Even them.',
      milo: 'Rubber boots! I knew I should have packed rubber boots!',
      guanyu: 'Fog and mud. A poor field for horses. A fine one for patience.',
      zhangfei: 'Mud up to my knees! Ha! I have fought in worse!',
      liubei: 'A sad, sinking land. The people here deserve better than fog and fear.' },
    danger: 'Spitting frogs, ghouls that **grab** you from the muck, and **Grogg the Toad King** on his toadstool throne. Mind the **poison**.',
    heroB: {
      bram: 'A Toad King? Does he grant wishes if I kiss him? ...Do not answer that.',
      mira: 'Poison frogs. Fine. Nobody lick anything. I am looking at you, Bram.',
      fen: 'If a ghoul grabs me, I will just run faster than its arm!',
      rosa: 'I packed antidotes. And towels. You will all need a towel.',
      yuki: 'Frozen toads do not croak.',
      gus: 'A KING OF TOADS! HIS ANTHEM SHALL BE ONE LONG RIBBIT!',
      brakka: 'Grabby ghouls? Brakka grabs back! Harder!',
      sera: 'A toad king? Darling, I only fight royalty with better taste in thrones.',
      garrick: 'Watch the waterline. Anything that rises out of it gets a musket ball.',
      sora: 'Even a toad king sings to the moon. Badly, but with feeling.',
      thorgar: 'A toad on a throne. I will blow him off it.',
      rei: 'Ghouls that grab. Then do not be where they reach.',
      milo: 'Poison frogs? Pip, do NOT eat the frogs.',
      guanyu: 'A toad who calls himself king. I have no patience for false lords.',
      zhangfei: 'A fat toad on a throne? I will make him hop!',
      liubei: 'A toad on a throne. A throne should serve the people, not sit on them.' },
    tip: 'The fog plays tricks on the eyes. Keep a **flag** lit and stay where you can see each other.',
    after: 'Grogg the Toad King sinks into his bog with one last, deeply offended croak.',
  },
  sky: {
    lead1: 'The trouble started high above the clouds, in the **Skyreach Ruins**. Thunder rolls up there on a clear day.',
    lead2: 'They fled down from the **Skyreach Ruins**, high above the clouds. Thunder rolls up there on a clear day.',
    heroA: {
      bram: 'Ruins in the sky? How do they not fall down? ...Should I not have asked?',
      mira: 'Floating islands defy every law I know. I am thrilled and deeply offended.',
      fen: 'Bridges over the clouds! Do NOT look down! ...I looked down.',
      rosa: 'The clouds look like big soft pillows. Please do not let me jump in.',
      yuki: 'Thin air. Cold wind. Comfortable.',
      gus: 'THE WIND! THE GREATEST FLUTE IN THE WORLD! HEAR IT HOWL!',
      brakka: 'Brakka is not afraid of heights. Heights should be afraid of Brakka!',
      sera: 'The sky itself! Finally, a stage tall enough for me.',
      garrick: 'Crosswinds. I will correct for drift. Every shot counts.',
      sora: 'Closer to the stars at last. I may never come down.',
      thorgar: 'Too high! Dwarves belong UNDER mountains, not above the clouds!',
      rei: 'Thin air. Light feet. Good.',
      milo: 'Sky ruins! Nobody has looted these yet. I mean, studied.',
      guanyu: 'High places demand steady feet. Walk carefully, friends.',
      zhangfei: 'So high! If I fall, catch me! I am heavy!',
      liubei: 'Above the clouds... from here you can see every village we fight for.' },
    danger: 'Harpies swoop out of the clouds, storm sprites call down **lightning**, and **Zephyra the Storm Griffin** rules the winds.',
    heroB: {
      bram: 'A griffin! Half bird, half lion, all trouble. I will punch both halves.',
      mira: 'Lightning seeks the tallest target. Bram, please stop standing on things.',
      fen: 'Harpies are fast? Cute. I am faster!',
      rosa: 'If the wind blows you away, I will come and find you. Eventually.',
      yuki: 'A storm is just weather with an attitude.',
      gus: 'THUNDER! AT LAST, A DRUMMER WORTHY OF ME!',
      brakka: 'Brakka will catch the griffin by the tail and swing it round and round!',
      sera: 'Wind? In my hair? Oh, she will pay for that.',
      garrick: 'Fast flyer. Lead the target. Reloading!',
      sora: 'Lightning is just a star in a terrible hurry.',
      thorgar: 'Lightning? Ha! I make my own thunder.',
      rei: 'A griffin is fast. I am faster.',
      milo: 'Harpies! Pip, these are NOT your cousins. Do not wave at them.',
      guanyu: 'Wings will not save them. My reach is long.',
      zhangfei: 'Birds?! Come down here and fight properly!',
      liubei: 'Griffins and harpies rule the sky? Then we take it back, one feather at a time.' },
    tip: 'Up there the wind will shove you around. Hold a **flag** and keep your feet planted.',
    after: 'Zephyra the Storm Griffin tumbles into the clouds below, shrieking about the weather.',
  },
  crystal: {
    lead1: 'The trouble started deep below, in the **Glimmerdeep Caverns**. The old mines glow at night, and something is spinning webs.',
    lead2: 'They crawled up out of the **Glimmerdeep Caverns**. The old mines glow at night, and something down there spins webs.',
    heroA: {
      bram: 'Shiny rocks! Can I keep one? I will keep one. I am keeping one.',
      mira: 'Luminescent crystal formations! I could study these for years. If nothing eats me first.',
      fen: 'Mine carts! Rails! The best race track ever built!',
      rosa: 'A dark, quiet cave... no. No napping. Not with all those webs.',
      yuki: 'Crystals and cold stone. Practically ice. I approve.',
      gus: 'THE ECHO IN HERE! EVERY NOTE COMES BACK TWICE AS GLORIOUS!',
      brakka: 'Brakka has fought in caves before! Brakka bumped his head in every single one.',
      sera: 'Glittering gems everywhere. Finally, a backdrop that matches my sparkle.',
      garrick: 'Close quarters. Ricochets. Mind your heads.',
      sora: 'A sky made of crystal, underground. The real stars must be so jealous.',
      thorgar: 'Caves! Crystal veins! Oh, I could live down here forever.',
      rei: 'Dark tunnels. Finally, somewhere comfortable.',
      milo: 'Glowing crystals! Free samples, anyone? ...No? More for me!',
      guanyu: 'Light born from stone. Even the earth keeps its own lanterns.',
      zhangfei: 'Shiny! Do you think the crystals taste like candy?',
      liubei: 'Crystal caves, glowing like lanterns. Even in the deep, there is light.' },
    danger: 'Cave spiders **web** you in place, crystal golems shrug off blows, and **Queen Arachnia** waits on her crystal throne.',
    heroB: {
      bram: 'A spider queen? I am not scared of spiders. I am scared of BIG spiders. ...Oh no.',
      mira: 'Eight legs, eight eyes, one very large problem. Stay out of the webs.',
      fen: 'Webs slow you down?! That is the worst thing I have ever heard!',
      rosa: 'Poor little spiderlings... oh, they bite. Fine. Hit them.',
      yuki: 'Crystal shatters. So does everything else, if it is cold enough.',
      gus: 'A QUEEN WITH EIGHT LEGS! SHE SHALL HAVE AN EIGHT-PART HARMONY!',
      brakka: 'Big spider? Brakka will make her legs into a very big necklace!',
      sera: 'Cobwebs. In my hair. I would rather burn the whole cave down. ...May I?',
      garrick: 'Golems are armoured. Aim for the cracks. Reloading!',
      sora: 'Her webs glitter like constellations. I will still cut them. Gently.',
      thorgar: 'Crystal golems? I know exactly where to put the charge.',
      rei: 'Webs cannot hold a shadow.',
      milo: 'Spider silk is worth a fortune. Pip, start collecting. Carefully.',
      guanyu: 'Stone giants and spiders. Stay in formation and they will break on us like waves.',
      zhangfei: 'Rock men and big spiders! Finally, things that can take a hit!',
      liubei: 'Golems and spiders in the dark. Keep the light high, and keep each other close.' },
    tip: 'It is darker than night down there. Keep your **flags** burning, and cut each other out of the webs.',
    after: 'Queen Arachnia shatters into a thousand glittering pieces. The caverns go quiet... mostly.',
  },
};

const FLEEING = {
  bram: 'Fleeing? From me? Fair.',
  mira: 'Fleeing from what, precisely? Please say "nothing".',
  fen: 'Fleeing is just running with feelings!',
  rosa: 'Poor things... they looked so tired.',
  yuki: 'Something bigger, then. Good.',
  gus: 'FLEEING! WHAT A DRAMATIC KEY CHANGE!',
  brakka: 'Fleeing! Brakka understands. Brakka is very scary.',
  sera: 'Fleeing from what? Not from me, surely. I am delightful.',
  garrick: 'Retreating troops mean a larger force behind them. Stay sharp.',
  sora: 'They ran like startled comets. Something must have frightened the night itself.',
  thorgar: 'Fleeing? Something scarier than me is out there. Hard to believe.',
  rei: 'Prey runs from a hunter. So who is hunting?',
  milo: 'When everyone runs one way, prices go up the other. Let us go that way.',
  guanyu: 'Monsters fleeing means something worse is coming. Be ready.',
  zhangfei: 'Running away?! COWARDS! Come back here!',
  liubei: 'When the monsters flee, the villagers are caught in their path. Hurry!'
};

const RIFT_A = {
  bram: 'A rift. Like a big crack? I can fix cracks. With my face.',
  mira: 'A hole in reality. Wonderful. I will take notes while we perish.',
  fen: 'Last one into the rift is a rotten wisp!',
  rosa: 'If we fix the sky... can I sleep for a week?',
  yuki: 'Ancient things break like anything else.',
  gus: 'THE FINAL ACT! TIME FOR THE BIG FINISH!',
  brakka: 'A hole in the sky? Brakka will jump in first!',
  sera: 'The final stage. Every great performance deserves a finale.',
  garrick: 'Unknown terrain, unknown enemy. Keep formation.',
  sora: 'A tear in the night sky. I will stitch it shut with starlight.',
  thorgar: 'A hole in the sky? Then we plug it. With explosives.',
  rei: 'The last mission. Stay in my shadow.',
  milo: 'The final adventure! I packed snacks for everyone. Pip packed seeds.',
  guanyu: 'The last battle. I swore an oath, and I will see it through.',
  zhangfei: 'The final fight! Let me drink to that first!',
  liubei: 'The last road. Whatever waits there, we walk it together.'
};
const RIFT_B = {
  bram: 'Then we will give it a stomach ache!',
  mira: 'We are, technically, the snack. Keep that in mind.',
  fen: 'It cannot eat what it cannot catch!',
  rosa: 'Stay close, everyone. I will keep the light on.',
  yuki: 'Let it try.',
  gus: 'ONE LAST SONG, FRIENDS! MAKE IT LOUD!',
  brakka: 'Brakka will feed it his axe! Handle first!',
  sera: 'It ate the sun? Then it will choke on me.',
  garrick: 'Then we give it something hard to swallow. Fix bayonets.',
  sora: 'Then it can try the stars. They are very, very hot.',
  thorgar: 'Hungry, is it? Let it chew on a powder keg!',
  rei: 'Then it will never see us coming.',
  milo: 'It ate the sun? Then it owes the whole world a refund.',
  guanyu: 'Then it will find the Green Dragon hard to swallow.',
  zhangfei: 'Ate the sun?! Then I will punch it until it spits it out!',
  liubei: 'It swallowed the sun? Then we will carry the light ourselves.'
};

// V4 rotation bosses (data/enemies.js BOSS_ROTATION): when a run rolls one of them for a biome, its danger / reaction /
// after lines replace the classic boss's (the biome lead-in stays). heroB = one line any hero may say.
const BOSS_STORY = {
  panda_sage: {
    danger: 'Goblins raid by day, **mushrooms explode** by night, and deep in the bamboo grove **Bamboro the Panda Sage** bars the way. If he sits down to **meditate**, he heals - so do not let him rest!',
    heroB: 'A panda that heals while we wait? Then we do not wait. We hit him!',
    after: 'Bamboro the Panda Sage bows, drops his staff and waddles off to find a snack. The Whisperwood breathes again.',
  },
  white_tiger: {
    danger: 'The dead do not stay down in the castle, and **Baihu the White Tiger Warlord** has taken its keep. His **claws come in threes**.',
    heroB: 'Three slashes, then a breath. Count them, then strike back!',
    after: 'Baihu the White Tiger Warlord sheathes his blade with a respectful nod, and his cubs tumble out after him.',
  },
  thunder_qilin: {
    danger: 'Frost wolves hunt the slopes, and **Lumikai the Thunder Qilin** gallops across the summit. His lightning **stuns**, and it loves to chase whoever strays too far.',
    heroB: 'Lightning that chases the stragglers? Then nobody straggles. Stay close!',
    after: 'Lumikai the Thunder Qilin sparks out with one last, very offended crackle. The peaks fall quiet.',
  },
  vermilion_phoenix: {
    danger: 'Fire imps dance on the lava, and **Solara the Vermilion Phoenix** burns over the caldera. Beat her once and she becomes a **burning egg** - break it fast, or she hatches again!',
    heroB: 'An egg that hatches into a second fight? Then we crack it, quickly!',
    after: 'Solara the Vermilion Phoenix fades into a shower of warm sparks. The mountain finally stops grumbling.',
  },
  lotus_koi: {
    danger: 'Toads croak in the bog, and **Rinnari the Lotus Koi Empress** swims beneath the lotus palace. Watch for **ripples** - she bursts out right under your feet.',
    heroB: 'A fish that swims through the ground? Keep moving and watch the ripples!',
    after: 'Rinnari the Lotus Koi Empress sinks back under the lilies with one last indignant splash.',
  },
  jade_dragon: {
    danger: 'Harpies ride the winds, and **Jadeon the Jade Sky Dragon** coils around the cloud temple. His **pearl beam** sweeps the whole arena.',
    heroB: 'A dragon with a glowing pearl beam. Wonderful. Dodge sideways, everyone!',
    after: 'Jadeon the Jade Sky Dragon drifts away on his little cloud, sulking. The sky clears to a gentle blue.',
  },
  black_tortoise: {
    danger: 'Spiders creep through the caverns, and **Old Shellmund the Black Tortoise** naps in the sunken grotto. When he hides in his **shell**, hits barely scratch him - dodge the geysers instead.',
    heroB: 'A turtle fortress. Fine. We wait for him to come out, then we pounce!',
    after: 'Old Shellmund the Black Tortoise pulls into his shell for a very, very long nap. The caverns go quiet.',
  },
  lion_dog: {
    danger: 'Up the castle stairs waits **Shishimaru the Lion-Dog Guardian**. He rolls a stone ball the size of a cart, and his **roar** shakes the steps.',
    heroB: 'A guard dog made of stone. Then we knock politely... with everything we have!',
    after: 'Shishimaru the Lion-Dog Guardian sits down on the top step and wags his stone tail. The castle is quiet again.',
  },
  scarab_pharaoh: {
    danger: 'Scorpions rule the sands, and in the sunken tomb **Scarabus the Sun-Beetle Pharaoh** rolls his blazing sun. When the floor **rumbles**, he is right under you.',
    heroB: 'A beetle king who swims through sand. Keep moving, all of you!',
    after: 'Scarabus the Sun-Beetle Pharaoh rolls his sun back into the tomb and shuts the door. The dunes are calm.',
  },
  dream_baku: {
    danger: 'Toads croak in the bog, and in the dreamy grove **Mumu the Dream-Eater Baku** snores. His **dream puddles** make you sleepy - stay awake!',
    heroB: 'A sleepy monster that makes us sleepy. Nobody yawn. I mean it.',
    after: 'Mumu the Dream-Eater Baku curls up and drifts back to sleep, snoring softly. The bog is peaceful.',
  },
  cloud_whale: {
    danger: 'Harpies ride the winds, and **Nimbulo the Cloud Whale** swims through the sea of clouds. He dives out of the sky, and in a storm his **lightning stuns**.',
    heroB: 'A whale. In the sky. Watch the edges - he dives from there!',
    after: 'Nimbulo the Cloud Whale blows a happy rainbow from his blowhole and swims away. The sky clears.',
  },
  star_jelly: {
    danger: 'Spiders creep through the caverns, and in the starfall lagoon **Lumedusa the Star Jelly** glows. Hurt her enough and she **splits** into little jellies!',
    heroB: 'A jelly that splits. Then we squish the little ones fast!',
    after: 'Lumedusa the Star Jelly drifts up into the cave ceiling like a falling star in reverse. The caverns go quiet.',
  },
};
/** A biome's story block with the run's rotation boss (bosses = run.bossPick {biome: bossId}) swapped in. */
function biomeStory(biome, bosses) {
  const B = BIOME_STORY[biome];
  const alt = B && bosses && BOSS_STORY[bosses[biome]];
  return alt ? Object.assign({}, B, alt) : B;
}

const ACT_CHAPTER = ['ACT I', 'ACT II', 'ACT III'];
const DEFAULT_FOCUS = { 1: [0.56, 0.36, 1.45], 2: [0.66, 0.3, 1.6] };

/** Act I script = prologue at the village + the act biome's lead-in (short = returning party: no prologue). */
function buildAct1(biome, short = false, bosses = null) {
  const B = biomeStory(biome, bosses) || BIOME_STORY.forest;
  return {
    bg: 'bg/old_well_village', music: 'calm', dark: 0.25, chapter: short ? 'ACT I' : 'PROLOGUE', subtitle: short ? BIOME_NAMES[biome] : 'The Broken Sky',
    lines: (short ? [{ who: 'oswin', text: 'Back again, little lights? Good. The sky is still broken, and the monsters are still hungry.' }] : PROLOGUE).concat([
      { who: 'oswin', text: B.lead1 },
      { who: 'hero', text: B.heroA },
      { who: 'oswin', text: B.danger, fx: 'shake' },
      { who: 'hero', fx: 'jump', text: B.heroB },
    ]),
  };
}
/** Act II script over the world map: the previous biome's boss falls, the new biome is introduced. */
function buildAct2(biome, prev, opts = {}) {
  const B = biomeStory(biome, opts.bosses) || BIOME_STORY.castle;
  const P = biomeStory(prev, opts.bosses);
  return {
    bg: opts.bg || 'bg/world_map', music: 'calm', dark: 0.3, focus: opts.focus || DEFAULT_FOCUS[1], chapter: 'ACT II', subtitle: BIOME_NAMES[biome] || 'The Road Ahead',
    lines: [
      { who: 'narrator', text: P ? P.after : 'The first of the eclipse\'s champions has fallen. The road ahead lies open.' },
      { who: 'oswin', text: 'Splendid work! But listen... those monsters were not attacking the village. They were **fleeing**.' },
      { who: 'hero', text: FLEEING },
      { who: 'oswin', text: B.lead2, fx: 'shake' },
      { who: 'hero', text: B.heroA },
      { who: 'oswin', text: B.danger },
      { who: 'hero', fx: 'jump', text: B.heroB },
      { who: 'oswin', text: B.tip },
    ],
  };
}
/** Act III script: the rift finale. */
function buildAct3(prev, opts = {}) {
  const P = biomeStory(prev, opts.bosses);
  return {
    bg: opts.bg || 'bg/world_map', music: 'calm', dark: 0.35, focus: opts.focus || DEFAULT_FOCUS[2], chapter: 'ACT III', subtitle: 'The Eclipse Rift',
    lines: [
      { who: 'narrator', text: P ? P.after : 'The second champion of the eclipse has fallen.' },
      { who: 'oswin', text: 'And yet the sky still spins out of order. Beyond the mountains lies the **Eclipse Rift**.' },
      { who: 'hero', text: RIFT_A },
      { who: 'oswin', text: 'Something ancient stirs at its heart. It ate the sun, and it is still hungry. Up there, it is always **night**.', fx: 'shake' },
      { who: 'hero', fx: 'jump', text: RIFT_B },
      { who: 'oswin', text: 'Stay together. Stay by the flags. ...And please, come back.' },
    ],
  };
}

export const STORY = {
  intro: buildAct1('forest'),
  act2: buildAct2('castle', 'forest'),
  act3: buildAct3('castle'),
  victory: {
    bg: 'bg/old_well_village', music: 'title', dark: 0.05, chapter: 'EPILOGUE', subtitle: 'Dawn Returns', sunrise: true,
    lines: [
      { who: 'narrator', text: 'The Colossus\' core cracks... and the sun climbs into the sky over Solmere. This time, it stays.' },
      { who: 'oswin', fx: 'jump', text: 'THE SUN! You did it! You wonderful, ridiculous little lights!' },
      { who: 'hero', fx: 'jump', text: {
        bram: 'I knew punching it would work.',
        mira: 'For the record, my fireball did most of that.',
        fen: 'Race you to the sunrise!',
        rosa: 'Good morning, everyone... and good night, everyone.',
        yuki: 'Too bright. ...Not bad, though.',
        gus: 'ENCORE! ENCORE! ...Nobody? Fine, I will do it myself!',
        brakka: 'Brakka told you! Hit it hard enough and even the sky gives up!',
        sera: 'And the sun rises... on me. As it should.',
        garrick: 'Target neutralised. Requesting permission to sleep for a week.',
        sora: 'The sun is back. The stars do not mind sharing. I will see them tonight.',
        thorgar: 'HA! Now THAT was an explosion worth writing home about!',
        rei: '...Mission complete. I may smile. Under the mask.',
        milo: 'Sunrise! Perfect light for opening the shop!',
        guanyu: 'The sun rises, and our oath is kept. That is enough for me.',
        zhangfei: 'HAHAHA! We won! Somebody open the biggest jar of sake!',
        liubei: 'The sun returns! Today, every village in Solmere wakes up safe.' } },
      { who: 'oswin', text: 'The whole village is throwing a feast in your honor. The goat is the guest of honor. Long story.' },
      { who: 'hero', text: {
        bram: 'Group hug?',
        mira: 'Absolutely not.',
        fen: 'Group race?',
        rosa: 'Group nap.',
        yuki: 'No.',
        gus: 'GROUP SONG!',
        brakka: 'GROUP HUG! Brakka insists! Nobody escapes!',
        sera: 'Only if somebody fixes my hair afterwards.',
        garrick: 'Group inspection? ...No? Fine. At ease.',
        sora: 'Group stargazing. Tonight. Bring blankets.',
        thorgar: 'Group toast! Dwarven ale for everyone!',
        rei: '...Fine. One hug. Quickly.',
        milo: 'Group portrait! Souvenir paintings, half price today!',
        guanyu: 'A hug? ...Very well. Briefly. Mind the beard.',
        zhangfei: 'GROUP HUG! I will squeeze everyone at once!',
        liubei: 'Brothers and sisters in arms, all of you. I swear it under the peach trees.' } },
      { who: 'narrator', text: 'And so the little lights of Solmere went home. Mostly in a straight line.' },
    ],
  },
  defeat: {
    bg: 'bg/camp', music: 'calm', dark: 0.35, chapter: null,
    lines: [
      { who: 'narrator', text: 'Somehow, the battered party stumbles back to the camp fire.' },
      { who: 'oswin', text: 'You made it back... barely. Rest, little lights. The flags will wait for you.' },
      { who: 'hero', text: {
        bram: 'We will get them next time. I think. Probably.',
        mira: 'I am writing a strongly worded letter to the darkness.',
        fen: 'I ran so fast I ran right out of the quest!',
        rosa: 'Let us nap first. Then we save the world.',
        yuki: 'Again. Right now.',
        gus: 'A SAD SONG... IN A MINOR KEY!',
        brakka: 'Brakka is not beaten. Brakka is resting. Stylishly.',
        sera: 'My hair is ruined. This is a tragedy in three acts.',
        garrick: 'A retreat is not a defeat. Regroup, resupply. Reloading!',
        sora: 'Even the moon has dark nights. Tomorrow, we shine again.',
        thorgar: 'A dwarf never loses. He just runs out of powder.',
        rei: 'Failed. Next time, no one will see us.',
        milo: 'A loss is just an investment in next time. Right, Pip?',
        guanyu: 'A defeat is a lesson paid in blood. We will not pay it twice.',
        zhangfei: 'Bah! I was only warming up! Next time I go first!',
        liubei: 'We fell today, but we fell together. Tomorrow, we rise together.' } },
      { who: 'oswin', text: 'Every journey makes you stronger. Spend your Silver Tokens wisely: the **Buff** page will make the next one easier.' },
    ],
  },
};

// fixed per-biome ids for previews / other screens: act1_<biome>, act2_<biome>, act3_rift
for (const b of Object.keys(BIOME_STORY)) { STORY['act1_' + b] = buildAct1(b); STORY['return_' + b] = buildAct1(b, true); STORY['act2_' + b] = buildAct2(b, null); }
STORY.act3_rift = buildAct3(null);

/** Rebuild intro / act2 / act3 for a run's biomes ([act1, act2, 'rift']). opts {bg, focus:[[u,v,z] per act], short
 *  (returning players: skip the village prologue)}. */
export function prepareStory(biomes = [], opts = {}) {
  const [a, b] = biomes;
  const f = opts.focus || [];
  const bosses = opts.bosses || null;
  if (BIOME_STORY[a]) STORY.intro = buildAct1(a, !!opts.short, bosses);
  if (BIOME_STORY[b]) STORY.act2 = buildAct2(b, a, { bg: opts.bg, focus: f[1], bosses });
  STORY.act3 = buildAct3(b, { bg: opts.bg, focus: f[2], bosses });
}

/** Register (and return the id of) the intro script of `act` in `biome`, coming from `prev`'s boss. */
export function actScriptId(act, biome, prev, bosses = null) {
  if (act <= 0) return 'intro';
  if (act >= 2) {
    const id = 'act3_from_' + (prev || 'x');
    STORY[id] = Object.assign({}, STORY.act3, { lines: buildAct3(prev, { bosses }).lines });
    return id;
  }
  const id = 'act2_' + biome + '_from_' + (prev || 'x');
  STORY[id] = Object.assign({}, STORY.act2, buildAct2(biome, prev, { bg: STORY.act2.bg, focus: STORY.act2.focus, bosses }));
  return id;
}
/** Chapter label + subtitle of an act script (e.g. for loading cards). */
export function actChapter(act, biome) { return { chapter: ACT_CHAPTER[act] || 'ACT', subtitle: BIOME_NAMES[biome] || '' }; }

/** Flatten a script for the party. heroIds: ids of heroes in the run (order = speaking order). Line texts come back in
 *  the current language (Thai via src/i18n/th_story.js), so the typewriter reveals translated text. */
export function resolveScript(id, heroIds = []) {
  const s = STORY[id];
  if (!s) return [];
  const ids = (heroIds || []).filter((h) => HEROES[h]);
  if (!ids.length) ids.push('bram');
  let turn = 0;
  const out = [];
  for (const l of s.lines) {
    if (l.who === 'hero') {
      const hid = ids[turn % ids.length]; turn++;
      const h = HEROES[hid];
      const t = typeof l.text === 'string' ? l.text : (l.text[hid] || Object.values(l.text)[0]);
      out.push({ who: hid, name: h ? h.name : hid, portrait: `heroes/${hid}_0`, side: 'right', text: speak(t), color: h ? h.color : '#fff', fx: l.fx || null, pitch: VOICE_PITCH[hid] || 1 });
    } else if (HEROES[l.who]) {
      if (!ids.includes(l.who)) continue; // a specific hero who is not in the party
      const h = HEROES[l.who];
      out.push({ who: l.who, name: h.name, portrait: `heroes/${l.who}_0`, side: 'right', text: speak(l.text), color: h.color, fx: l.fx || null, pitch: VOICE_PITCH[l.who] || 1 });
    } else {
      const sp = SPEAKERS[l.who] || { name: l.who, portrait: null, side: 'left' };
      out.push({ who: l.who, name: sp.name, portrait: sp.portrait, side: sp.side, text: speak(l.text), color: sp.color, fx: l.fx || null, pitch: sp.pitch || 1 });
    }
  }
  return out;
}
