// Thai for the V8 "sword" Explore heroes (src/data/heroes_v8/sword.js): Rook, Sylas, Hrolf, Morgash - voice lines,
// camp chatter, ability shouts, ult callouts (calloutFx upper-cases ultName + '!') and hero card text.
// Rook = ข้า / พวกเจ้า (cocky young pirate, "เพื่อนยาก" for matey); Sylas = ข้า / ท่าน (calm, polite elf);
// Hrolf = ข้า / เพื่อน (jolly viking orc); Morgash = ข้า / เจ้า + himself by name (proud shadow orc).
// Hero names stay in Latin script in both languages.
const DICT = {
  // ---------------------------------------------------------------- Rook (Pirate Swashbuckler)
  "Patch me up, matey! I'm leaking like an old barrel!": 'ช่วยปะแผลให้ที เพื่อนยาก! ข้ารั่วยังกะถังไม้เก่า ๆ!',
  "It's darker than the bottom of the sea... and I've BEEN there.": 'มืดกว่าก้นทะเลอีก... แล้วข้าก็เคยลงไปมาแล้วด้วย',
  "Can't see a thing! Who blew out the lanterns?!": 'มองไม่เห็นอะไรเลย! ใครเป่าตะเกียงดับ?!',
  'Hoist the colours, you lazy flag!': 'ชักธงขึ้นไป เจ้าธงขี้เกียจ!',
  'That flag is ours now! Plunder secured!': 'ธงนั่นเป็นของเราแล้ว! ปล้นสำเร็จ!',
  'Oi! Nobody steals from a pirate! ...Except other pirates.': 'เฮ้ย! ไม่มีใครขโมยของโจรสลัดได้! ...ยกเว้นโจรสลัดด้วยกัน',
  'Up you get! No sleeping on deck!': 'ลุกขึ้น! ห้ามนอนบนดาดฟ้าเรือ!',
  'Tell the sea... I was handsome...': 'บอกทะเลด้วย... ว่าข้าหล่อ...',
  'Yo-ho!': 'โยโฮ่!',
  'Ahoy, mateys! Still sore about our little duel?': 'อะฮอย เพื่อนยาก! ยังเจ็บใจเรื่องที่เราดวลกันอยู่อีกเหรอ?',
  'Boarding party, GO!': 'หน่วยบุกขึ้นเรือ ลุย!',
  'FIRE ALL CANNONS!': 'ยิงปืนใหญ่ทุกกระบอก!',
  'I only fought you lot because you looked rich. You were not.': 'ข้าสู้กับพวกเจ้าก็เพราะดูรวยน่ะ ปรากฏว่าไม่เลย',
  'Every scar has a story. Most of mine are lies.': 'ทุกรอยแผลมีเรื่องเล่า ส่วนใหญ่ของข้าเป็นเรื่องโกหก',
  'One day I will have a real ship. With real cannons. And a parrot!': 'สักวันข้าจะมีเรือจริง ๆ มีปืนใหญ่จริง ๆ แล้วก็มีนกแก้วด้วย!',
  'GHOST SHIP BROADSIDE!': 'ระดมยิงเรือผี!',
  // ---------------------------------------------------------------- Sylas (Elven Guardian)
  'I am wounded. The forest will mend me... slowly.': 'ข้าบาดเจ็บ ผืนป่าจะเยียวยาข้า... อย่างช้า ๆ',
  'The dark is thick here. Even the owls have gone quiet.': 'ความมืดที่นี่หนาทึบนัก แม้แต่นกฮูกยังเงียบเสียง',
  'I cannot see. Listen... follow my voice.': 'ข้ามองไม่เห็น ฟังให้ดี... ตามเสียงข้ามา',
  'Rise, little flag, as a sapling rises to the sun.': 'ตั้งขึ้นเถิดธงน้อย ดั่งต้นกล้าที่ชูยอดสู่ดวงตะวัน',
  'The flag stands tall. The forest approves.': 'ธงตั้งตระหง่านแล้ว ผืนป่าพอใจ',
  'Our flag has fallen. We will raise it again, as spring returns.': 'ธงของเราล้มลงแล้ว เราจะชูมันขึ้นใหม่ ดั่งฤดูใบไม้ผลิที่หวนคืน',
  'Breathe. The roots hold you. Now stand.': 'หายใจเข้า รากไม้โอบอุ้มท่านไว้ ลุกขึ้นเถิด',
  'The leaves... are falling...': 'ใบไม้... กำลังร่วงหล่น...',
  'Return to the soil.': 'จงคืนสู่ผืนดิน',
  'Peace, travellers. I have found tracks of your little friend.': 'สันติแด่ท่าน นักเดินทาง ข้าพบรอยเท้าของเพื่อนตัวน้อยของพวกท่านแล้ว',
  'Thorns, rise!': 'หนามเอ๋ย จงผุดขึ้น!',
  'Run free, Spirit of the Wood!': 'วิ่งไปอย่างอิสระ วิญญาณแห่งพงไพร!',
  'Your lost friend left tiny paw prints by the river. We are close.': 'เพื่อนที่หายไปของพวกท่านทิ้งรอยอุ้งเท้าเล็ก ๆ ไว้ริมแม่น้ำ เราใกล้แล้ว',
  'I have guarded this forest for three hundred years. You are my favourite visitors.': 'ข้าเฝ้าป่านี้มาสามร้อยปีแล้ว พวกท่านคือแขกที่ข้าชอบที่สุด',
  'Sleep. I will keep watch. Elves need very little sleep.': 'นอนเถิด ข้าจะเฝ้ายามเอง เอลฟ์ต้องการการนอนเพียงน้อยนิด',
  'SPIRIT STAG!': 'กวางวิญญาณ!',
  // ---------------------------------------------------------------- Hrolf (Orc Viking)
  'I need a healer! And then a feast!': 'ข้าต้องการหมอ! แล้วก็งานเลี้ยงด้วย!',
  'Dark as a winter night up north... I miss home.': 'มืดยังกับคืนฤดูหนาวทางเหนือ... ข้าคิดถึงบ้าน',
  "Can't see! Then I swing at the loudest noise!": 'มองไม่เห็น! งั้นข้าจะฟาดไปที่เสียงที่ดังที่สุด!',
  'Raise the banner! High, like a longship sail!': 'ชูธงขึ้น! สูง ๆ เหมือนใบเรือยาวไวกิ้ง!',
  'SKOL! The flag is ours!': 'สกอล! ธงเป็นของเราแล้ว!',
  'They took our banner?! To the longships! ...We have no longships.': 'พวกมันเอาธงเราไปเหรอ?! ขึ้นเรือยาวเร็ว! ...เราไม่มีเรือยาวนี่หว่า',
  'Up, shield-friend! No napping in battle!': 'ลุกขึ้น เพื่อนร่วมโล่! ห้ามงีบกลางศึก!',
  'Is this... Valhalla...? It smells like mud...': 'นี่คือ... วัลฮัลลาเหรอ...? กลิ่นเหมือนโคลนเลย...',
  'SKOL!': 'สกอล!',
  'HAIL, friends! Who wants to hear a saga?': 'สวัสดี เพื่อนเอ๋ย! ใครอยากฟังมหากาพย์บ้าง?',
  'CATCH!': 'รับไปซะ!',
  'HEAR THE HORN OF VALHALLA!': 'จงฟังเสียงเขาสัตว์แห่งวัลฮัลลา!',
  'I wrote a saga about our last fight. It has forty verses. Want to hear it?': 'ข้าแต่งมหากาพย์เรื่องศึกครั้งล่าสุดของเรา มีสี่สิบท่อน อยากฟังไหม?',
  'Back home we sail longships over frozen seas. Here we walk. A lot.': 'ที่บ้านเราแล่นเรือยาวข้ามทะเลน้ำแข็ง ที่นี่เราเดิน เดินเยอะมาก',
  'An axe, a shield, a fire and friends. What more does an orc need? ...Mead.': 'ขวาน โล่ กองไฟ และเพื่อน ออร์คต้องการอะไรอีก? ...เหล้าน้ำผึ้ง',
  'CALL OF VALHALLA!': 'เสียงเรียกแห่งวัลฮัลลา!',
  // ---------------------------------------------------------------- Morgash (Shadow Orc)
  'Blood... It only makes the shadow hungrier.': 'เลือด... มันยิ่งทำให้เงาหิวกระหาย',
  'Darkness. My old friend. ...Why does it feel so cold tonight?': 'ความมืด สหายเก่าของข้า ...ทำไมคืนนี้มันหนาวนัก?',
  'Even I cannot see. This is not my shadow.': 'แม้แต่ข้ายังมองไม่เห็น นี่ไม่ใช่เงาของข้า',
  'Rise. Do not make me ask twice.': 'ตั้งขึ้น อย่าให้ข้าต้องสั่งซ้ำ',
  'The flag kneels to Morgash.': 'ธงคุกเข่าให้ Morgash แล้ว',
  'Who dares take what Morgash guards?!': 'ใครกล้าแย่งสิ่งที่ Morgash เฝ้าอยู่?!',
  'Get up. Nobody falls until I say so.': 'ลุกขึ้น ไม่มีใครล้มได้จนกว่าข้าจะอนุญาต',
  'Not... yet... Morgash does not... yield...': 'ยัง... ไม่... Morgash ไม่มีวัน... ยอมแพ้...',
  'Into the dark.': 'ลงสู่ความมืดซะ',
  'You beat me. Again. ...Fine. Morgash walks with you.': 'เจ้าชนะข้า อีกแล้ว ...ก็ได้ Morgash จะเดินไปกับเจ้า',
  'Behind you.': 'ข้างหลังเจ้า',
  'Let the sun go dark!': 'จงให้ตะวันมืดดับ!',
  'You beat me three times. I counted. Next time it will be different.': 'เจ้าชนะข้าสามครั้ง ข้านับไว้ คราวหน้าจะไม่เหมือนเดิม',
  'This fire is too bright. ...Sit closer. It is warm.': 'กองไฟนี้สว่างเกินไป ...นั่งใกล้ ๆ สิ มันอุ่นดี',
  'My axe drinks light. Do not lend it a lantern.': 'ขวานของข้าดื่มกินแสง อย่าให้มันยืมตะเกียงล่ะ',
  'ECLIPSE REAPER!': 'มัจจุราชสุริยคราส!',

  // ---------------------------------------------------------------- hero card text (heroes_v8/sword.js)
  'Pirate Swashbuckler': 'นักดาบโจรสลัด',
  'Melee Duelist': 'นักดวลระยะประชิด',
  'A cocky young pirate with a skull tricorn, a red bandana, a notched cutlass and a flintlock tucked in his belt. He picks a fight first and asks questions never, and he is much nicer once you have beaten him.':
    'โจรสลัดหนุ่มจอมกวน สวมหมวกสามเหลี่ยมลายหัวกะโหลก ผ้าโพกหัวสีแดง ถือดาบโค้งบิ่น ๆ และเหน็บปืนคาบศิลาไว้ที่เข็มขัด ชอบหาเรื่องก่อนโดยไม่ถามอะไรสักคำ แต่พอแพ้แล้วนิสัยดีขึ้นเยอะเลย',
  'Flintlock Flourish': 'ลีลาปืนคาบศิลา',
  'Every 4th basic attack also fires his flintlock pistol: 16 dmg, pierces 1 monster': 'การโจมตีปกติทุกครั้งที่ 4 จะยิงปืนคาบศิลาด้วย: ดาเมจ 16 ทะลุมอนสเตอร์ได้ 1 ตัว',
  'Cutlass Slash': 'ฟันดาบโค้ง',
  'Quick slashes that switch sides (115°, 118 px): 11 dmg each.': 'ฟันเร็วสลับซ้ายขวา (115°, 118 px): ครั้งละ 11 ดาเมจ',
  'Boarding Rush': 'บุกขึ้นเรือ',
  'Dashes 270 px, slashing everything in the way (26 dmg, 0.6 s stun), then fires a point-blank pistol blast (70°, 230 px): 24 dmg and big knockback.':
    'พุ่งตัวไป 270 px ฟันทุกอย่างที่ขวางทาง (ดาเมจ 26 สตัน 0.6 วิ.) แล้วยิงปืนระยะเผาขน (70°, 230 px): ดาเมจ 24 และผลักกระเด็นไกล',
  'Ghost Ship Broadside': 'ระดมยิงเรือผี',
  'A glowing ghost galleon sails over the aim point and fires 3 broadsides: 15 cannonballs (r 90) of 32 dmg with knockback.':
    'เรือใบผีเรืองแสงแล่นผ่านเหนือจุดเล็งแล้วระดมยิงกราบเรือ 3 ชุด: ลูกปืนใหญ่ 15 ลูก (r 90) ลูกละ 32 ดาเมจ พร้อมผลักกระเด็น',

  'Elven Guardian': 'ผู้พิทักษ์เอลฟ์',
  'Tank / Support': 'แทงก์ / สนับสนุน',
  "A calm elf warden of the old forest with golden hair, leaf-pattern armour and a living leaf shield. He can follow a squirrel's trail through a storm, and he has offered to help find your lost little friend.":
    'เอลฟ์ผู้พิทักษ์ป่าเก่าแก่ผู้สุขุม ผมสีทอง สวมเกราะลายใบไม้และถือโล่ใบไม้ที่มีชีวิต เขาตามรอยกระรอกได้แม้กลางพายุ และอาสาช่วยตามหาเพื่อนตัวน้อยที่หายไปของพวกเจ้า',
  'Leafguard': 'เกราะใบไม้',
  'His basic hits grow a leaf shield on him: +2% max HP per hit, up to 15% (fades 6 s after his last hit)':
    'การโจมตีปกติที่โดนเป้าจะสร้างโล่ใบไม้ให้ตัวเขา: +2% ของ HP สูงสุดต่อครั้ง สูงสุด 15% (หายไป 6 วิ. หลังโจมตีโดนครั้งล่าสุด)',
  'Leafblade': 'ดาบใบไม้',
  'A graceful elven slash (130°, 122 px): 14 dmg, knockback and a flurry of leaves.': 'ฟันดาบอย่างสง่างามแบบเอลฟ์ (130°, 122 px): ดาเมจ 14 ผลักกระเด็น พร้อมใบไม้ปลิวว่อน',
  'Thornward': 'ปราการหนาม',
  'Glowing thorn vines burst out around Sylas (r 200): 24 dmg and roots monsters for 1.2 s. Allies within 320 px get a leaf shield worth 12% of their max HP for 5 s.':
    'เถาหนามเรืองแสงพุ่งออกรอบตัว Sylas (r 200): ดาเมจ 24 และตรึงมอนสเตอร์ไว้ 1.2 วิ. เพื่อนในระยะ 320 px ได้โล่ใบไม้เท่ากับ 12% ของ HP สูงสุดนาน 5 วิ.',
  'Spirit Stag': 'กวางวิญญาณ',
  'A great glowing spirit stag charges 950 px ahead (width 190): 70 dmg, knockback and a 1 s stun. Allies it passes get a leaf shield (15% max HP, 6 s), and its trail of flowers heals 6 HP/s for 4 s.':
    'กวางวิญญาณเรืองแสงตัวใหญ่พุ่งชาร์จไปข้างหน้า 950 px (กว้าง 190): ดาเมจ 70 ผลักกระเด็นและสตัน 1 วิ. เพื่อนที่มันวิ่งผ่านได้โล่ใบไม้ (15% ของ HP สูงสุด นาน 6 วิ.) และเส้นทางดอกไม้ที่มันทิ้งไว้ฟื้น HP 6 ต่อวิ. นาน 4 วิ.',

  'Orc Viking': 'ไวกิ้งออร์ค',
  'Melee Bruiser / War Cry': 'นักสู้ระยะประชิด / เสียงร้องศึก',
  'A cheerful orc raider with a horned helm, a braided red beard and a bearded axe. He sings sagas very badly and fights very well, and his war horn can be heard three valleys away.':
    'นักปล้นออร์คอารมณ์ดี สวมหมวกมีเขา เคราแดงถักเปีย ถือขวานเครา ร้องเพลงมหากาพย์ได้แย่มากแต่สู้ได้เก่งมาก และเสียงเขาสัตว์ศึกของเขาดังไปไกลถึงสามหุบเขา',
  'Berserkergang': 'คลั่งศึก',
  'Each monster he slays gives +8% attack speed and +4% move speed for 5 s (stacks up to 4)': 'ทุกมอนสเตอร์ที่เขาสังหารให้ความเร็วโจมตี +8% และความเร็วเคลื่อนที่ +4% นาน 5 วิ. (ซ้อนได้ 4 ชั้น)',
  'Bearded Axe': 'ขวานเครา',
  'A heavy axe chop (150°, 128 px): 18 dmg and knockback.': 'จามขวานหนัก ๆ (150°, 128 px): ดาเมจ 18 และผลักกระเด็น',
  'Hurl Axe': 'ขว้างขวาน',
  'Hurls a spinning, glowing axe 560 px ahead that pierces every monster (26 dmg), then it flies back to him and hits them again (26 dmg).':
    'ขว้างขวานเรืองแสงหมุนติ้วไปข้างหน้า 560 px ทะลุมอนสเตอร์ทุกตัว (ดาเมจ 26) แล้วบินกลับมาหาเขาและฟันซ้ำอีกครั้ง (ดาเมจ 26)',
  'Call of Valhalla': 'เสียงเรียกแห่งวัลฮัลลา',
  'Blows his war horn: 3 aurora shockwaves (r 340) of 20 dmg + 0.7 s stun, lightning strikes 6 monsters nearby for 34 dmg, and allies within 520 px get +25% damage and +15% move speed for 8 s.':
    'เป่าเขาสัตว์ศึก: คลื่นกระแทกแสงออโรรา 3 ระลอก (r 340) ดาเมจ 20 + สตัน 0.7 วิ. สายฟ้าฟาดมอนสเตอร์ใกล้ ๆ 6 ตัว ตัวละ 34 ดาเมจ และเพื่อนในระยะ 520 px ได้ดาเมจ +25% และความเร็วเคลื่อนที่ +15% นาน 8 วิ.',

  'Shadow Orc': 'ออร์คเงา',
  'Melee Bruiser / Assassin': 'นักสู้ระยะประชิด / นักลอบสังหาร',
  'An ash-skinned orc warlord with glowing violet eyes and a cursed rune-axe that drinks the light. Proud and stubborn: he only yields to someone who has beaten him more than once.':
    'ขุนศึกออร์คผิวสีเถ้าถ่าน ดวงตาเรืองแสงสีม่วง ถือขวานรูนต้องสาปที่ดูดกลืนแสง หยิ่งทะนงและดื้อรั้น เขาจะยอมสยบให้เฉพาะคนที่เอาชนะเขาได้มากกว่าหนึ่งครั้งเท่านั้น',
  'Unyielding Shadow': 'เงาไม่ยอมสยบ',
  'Below 40% HP he deals +25% damage and heals for 10% of the damage he deals': 'เมื่อ HP ต่ำกว่า 40% เขาสร้างดาเมจ +25% และฟื้น HP 10% ของดาเมจที่ทำได้',
  'Shadow Cleave': 'ผ่าเงา',
  'A cleave of violet shadow (140°, 126 px): 16 dmg and knockback.': 'ฟันผ่าด้วยเงาสีม่วง (140°, 126 px): ดาเมจ 16 และผลักกระเด็น',
  'Shadow Step': 'ก้าวเงา',
  'Melts into shadow and reappears up to 340 px away (behind the closest monster there) with an X-slash (r 150): 32 dmg and a 0.8 s stun. The shadow he leaves behind bursts for 20 dmg (r 140).':
    'หลอมตัวเข้ากับเงาแล้วโผล่ออกมาไกลสุด 340 px (ด้านหลังมอนสเตอร์ที่ใกล้จุดนั้นที่สุด) พร้อมฟันกากบาท (r 150): ดาเมจ 32 และสตัน 0.8 วิ. เงาที่ทิ้งไว้ระเบิดออก ดาเมจ 20 (r 140)',
  'Eclipse Reaper': 'มัจจุราชสุริยคราส',
  'Darkens the sun over the aim point: shadow tendrils slow monsters inside (r 280) by 60%, 4 phantom axe slashes deal 18 dmg each, then a giant shadow axe falls from the eclipse: 72 dmg, knockback and a 1 s stun.':
    'บดบังดวงอาทิตย์เหนือจุดเล็ง: หนวดเงาทำให้มอนสเตอร์ในวง (r 280) ช้าลง 60% ขวานภูตฟัน 4 ครั้ง ครั้งละ 18 ดาเมจ แล้วขวานเงายักษ์ร่วงลงมาจากสุริยคราส: ดาเมจ 72 ผลักกระเด็นและสตัน 1 วิ.',

  // ---------------------------------------------------------------- V9 camp chatter (scenes/hub_npc.js LINES.<id>.idle; greetings are in th_voice.js NAMED)
  'The Salty Biscuit is still leaking. I named the leak. Her name is Gertrude.': 'เรือ Salty Biscuit ยังรั่วอยู่เลย ข้าตั้งชื่อรูรั่วแล้ว ชื่อ Gertrude',
  'A world of books means a world of treasure maps. Arcadus, here I come!': 'โลกแห่งหนังสือก็คือโลกแห่งแผนที่สมบัติ Arcadus ข้ามาแล้ว!',
  'Mary says the sea misses me. Of course it does. I am wonderful.': 'Mary บอกว่าทะเลคิดถึงข้า แน่นอนอยู่แล้ว ข้าออกจะยอดเยี่ยม',
  'I dueled the training dummy. It never moved. Coward.': 'ข้าดวลกับหุ่นฝึกซ้อม มันไม่ขยับเลยสักนิด ไอ้ขี้ขลาด',
  'I attempted a joke today. Nobody laughed. I believe it was a very good joke.': 'วันนี้ข้าลองเล่ามุก ไม่มีใครหัวเราะ ข้าเชื่อว่ามันเป็นมุกที่ดีมาก',
  'A rabbit sleeps by my boot. I will not move until morning.': 'กระต่ายหลับอยู่ข้างรองเท้าข้า ข้าจะไม่ขยับจนกว่าจะเช้า',
  'In Arcadus, even the forests are stories. I guard mine with care.': 'ใน Arcadus แม้แต่ผืนป่าก็คือเรื่องราว ข้าเฝ้าเรื่องของข้าอย่างระมัดระวัง',
  'Isabel\'s bear sat on me. I have forgiven him. Mostly.': 'หมีของ Isabel นั่งทับข้า ข้าให้อภัยมันแล้ว ส่วนใหญ่นะ',
  'Brakka and I had a hugging contest. We both lost. Our ribs won.': 'ข้ากับ Brakka แข่งกอดกัน แพ้ทั้งคู่ ซี่โครงชนะ',
  'My saga has forty-two verses now. Gus is jealous!': 'มหากาพย์ของข้ามีสี่สิบสองท่อนแล้ว Gus อิจฉาแน่!',
  'A world of books? Then somewhere there is a saga about ME! SKOL!': 'โลกแห่งหนังสืองั้นรึ? งั้นที่ไหนสักแห่งต้องมีมหากาพย์เกี่ยวกับข้าแน่! สกอล!',
  'My longship is still frozen in Frostvein Lake. She is very patient.': 'เรือยาวของข้ายังแข็งเป็นน้ำแข็งอยู่ที่ Frostvein Lake เธออดทนมากเลยล่ะ',
  'Morgash beat the training dummy. Not satisfying.': 'Morgash ชนะหุ่นฝึกซ้อม ไม่สะใจเลย',
  'Hana made Morgash a sandwich. Morgash will protect Hana forever.': 'Hana ทำแซนด์วิชให้ Morgash Morgash จะปกป้อง Hana ตลอดไป',
  'The Gloom tastes like old ink. Morgash does not like it.': 'เงามืดมีรสเหมือนหมึกเก่า Morgash ไม่ชอบ',
  'Guan Yu duels Morgash after tea. Morgash drinks fast.': 'Guan Yu จะดวลกับ Morgash หลังดื่มชา Morgash เลยดื่มเร็วมาก',
};

export default DICT;
