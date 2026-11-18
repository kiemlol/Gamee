// Thai for the V8 Explore heroes, group "gunner": Durgan (Mountain King), Rurik (Runesmith), Harok (Deadeye Veteran).
// Voice lines, camp chatter, ability shouts / ult callouts / stickers, and hero card text (src/data/heroes_v8/gunner.js).
// Durgan = ข้า / เจ้า (proud exiled dwarf king), Rurik = ข้า / เจ้า (eager young runesmith), Harok = ฉัน / เจ้าหนู (dry,
// grizzled veteran). Hero names stay in Latin script in both languages.
const DICT = {
  // ---------------------------------------------------------------- Durgan voice
  'The king is wounded! A healer, by royal decree!': 'องค์ราชาบาดเจ็บ! หมอหลวงอยู่ไหน นี่คือพระราชโองการ!',
  'Darker than the deepest hall of my mountain...': 'มืดยิ่งกว่าท้องพระโรงที่ลึกที่สุดใต้ภูเขาของข้า...',
  'I cannot see! Guards! ...Ah. I have no guards.': 'ข้ามองไม่เห็น! ทหารองครักษ์! ...อ้อ ข้าไม่มีองครักษ์แล้วนี่',
  'Raise the banner, in the name of the Mountain!': 'ชักธงขึ้น ในนามแห่งขุนเขา!',
  'This land is claimed for the Mountain Throne!': 'แผ่นดินนี้เป็นของบัลลังก์ขุนเขาแล้ว!',
  'Treason! They took our banner!': 'กบฏ! พวกมันชิงธงของเราไป!',
  'Rise, loyal subject. Your king commands it.': 'ลุกขึ้นเถิด ข้ารับใช้ผู้ภักดี ราชาของเจ้าสั่ง',
  'A king... does not... kneel...': 'ราชา... ไม่มีวัน... คุกเข่า...',
  'Bow!': 'ก้มหัวซะ!',
  'Kneel. ...Fine, a nod will do.': 'คุกเข่าซะ ...ก็ได้ พยักหน้าก็พอ',
  'Kneel before the mountain!': 'คุกเข่าต่อหน้าขุนเขาซะ!',
  'I am the KING of this mountain!': 'ข้าคือราชาแห่งขุนเขานี้!',
  'A crown is heavy. That is why dwarves have strong necks.': 'มงกุฎมันหนัก คนแคระถึงได้คอแข็งแรงไงล่ะ',
  'Once I ruled a mountain. Now I rule this campfire. It will do.': 'ครั้งหนึ่งข้าปกครองภูเขาทั้งลูก ตอนนี้ปกครองกองไฟนี่ ก็พอไหว',
  'This blunderbuss was forged from the royal treasury. All of it.': 'ปืนปากแตรกระบอกนี้หลอมจากท้องพระคลังหลวง ทั้งคลังเลยนะ',
  // ---------------------------------------------------------------- Rurik voice
  'My runes are flickering! Healer!': 'อักขระของข้ากะพริบแล้ว! หมอ!',
  'Too dark... even the runes are whispering.': 'มืดเกินไป... ขนาดอักขระยังกระซิบกันเลย',
  "Can't see a thing! Good thing my runes glow!": 'มองไม่เห็นอะไรเลย! ดีนะที่อักขระของข้าเรืองแสง!',
  'A rune of rising, for the flag!': 'อักขระแห่งการเหิน มอบให้ธงผืนนี้!',
  'Flag secured! I will carve its name in stone.': 'ยึดธงได้แล้ว! ข้าจะสลักชื่อมันลงบนหิน',
  'They stole our flag! That is a curse-rune offence!': 'พวกมันขโมยธงเรา! โทษฐานนี้ต้องโดนอักขระสาป!',
  'Up you get! A rune of mending, on the house.': 'ลุกขึ้น! อักขระสมานแผล ข้าแถมให้ฟรี',
  'The runes... went dark...': 'อักขระ... ดับลงแล้ว...',
  'Branded!': 'ประทับตรา!',
  'Hail, friend! Want to see a rune?': 'สวัสดีเพื่อน! อยากดูอักขระไหม?',
  'Thunder in the stone!': 'สายฟ้าในศิลา!',
  'By the runes of my fathers!': 'ด้วยอักขระแห่งบรรพบุรุษ!',
  'This rune means "boom". So does this one. Dwarvish is a practical language.': 'อักขระตัวนี้แปลว่า "ตูม" ตัวนี้ก็ด้วย ภาษาคนแคระใช้งานได้จริงมาก',
  'I carve one rune every night. Grandfather carved two. Show-off.': 'ข้าสลักอักขระคืนละตัว ปู่ข้าสลักคืนละสองตัว ขี้อวดจริง ๆ',
  'Every shell gets a name. This one is called Gerda.': 'กระสุนทุกนัดต้องมีชื่อ นัดนี้ชื่อ Gerda',
  // ---------------------------------------------------------------- Harok voice
  'Took one. Patch me up, will you?': 'โดนเข้าไปนัดนึง ช่วยปะแผลให้ทีได้ไหม?',
  'Dark as a powder cellar. Seen worse.': 'มืดเหมือนห้องเก็บดินปืน เคยเจอแย่กว่านี้',
  "Can't see. One eye was bad enough!": 'มองไม่เห็น ตาบอดข้างเดียวก็แย่พอแล้ว!',
  'Taking the flag. Cover me.': 'กำลังยึดธง คุ้มกันฉันด้วย',
  'Flag secured. Textbook.': 'ยึดธงได้แล้ว ตามตำรา',
  "Flag's gone. Somebody wasn't watching.": 'ธงหายไปแล้ว มีคนไม่ได้เฝ้ายาม',
  'Up, rookie. Not today.': 'ลุกขึ้น เจ้าหนู วันนี้ยังไม่ถึงเวลา',
  'Getting... too old... for this...': 'แก่เกินไป... สำหรับเรื่องแบบนี้...',
  'Bullseye.': 'เข้าเป้า',
  'Hmph. Another recruit.': 'หึ ทหารใหม่อีกคนสินะ',
  'Turret down. Watch this.': 'ตั้งป้อมปืนแล้ว ดูให้ดี',
  'Drones up! Light them up!': 'ปล่อยโดรน! ยิงให้ไหม้!',
  'Lost the eye in the Ash War. Kept the aim.': 'เสียตาไปในสงครามเถ้าธุลี แต่ฝีมือเล็งยังอยู่',
  'The drones are called Bolt and Rivet. Better company than most soldiers.': 'โดรนสองตัวชื่อ Bolt กับ Rivet เป็นเพื่อนที่ดีกว่าทหารส่วนใหญ่อีก',
  'Forty years of wars. This campfire is the best part.': 'สี่สิบปีในสนามรบ กองไฟตรงนี้คือช่วงที่ดีที่สุด',
  // ---------------------------------------------------------------- ult callouts (player.js: ultName upper-case + '!') + stickers
  'KING OF THE MOUNTAIN!': 'ราชาแห่งขุนเขา!',
  'RUNE OF RUIN!': 'อักขระแห่งหายนะ!',
  'ORB DRONES!': 'โดรนลูกแก้ว!',
  'KNEEL!': 'คุกเข่า!',
  'MOUNTAIN KING!': 'ราชาขุนเขา!',
  'RUNES OF RUIN!': 'อักขระหายนะ!',

  // ---------------------------------------------------------------- hero card text (names stay Latin)
  'Mountain King': 'ราชาขุนเขา',
  'Runesmith': 'ช่างอักขระ',
  'Deadeye Veteran': 'พลแม่นปืนผ่านศึก',
  'Close-range Cannoneer / Bruiser': 'มือปืนใหญ่ระยะประชิด / สายลุย',
  'Ranged / Rune Control': 'ระยะไกล / ควบคุมด้วยอักขระ',
  'Long-range Sniper / Gadgets': 'พลซุ่มยิงระยะไกล / อุปกรณ์กล',
  'The exiled king of the Iron Mountain: a white braided beard, a jewelled crown and a golden royal blunderbuss. Gruff, proud and fiercely protective of "his people", which now includes you.':
    'ราชาพลัดถิ่นแห่งภูเขาเหล็ก เคราขาวถักเปีย มงกุฎประดับอัญมณี และปืนปากแตรทองคำประจำราชวงศ์ ปากแข็ง ถือตัว แต่ปกป้อง "ประชาชนของเขา" สุดหัวใจ ซึ่งตอนนี้ก็รวมถึงเจ้าด้วย',
  'A young dwarven runesmith with a fiery braided beard and a cannon carved with glowing runes. Every shell he loads is hand-engraved, and every rune has a story he would love to tell you.':
    'ช่างอักขระคนแคระหนุ่ม เคราถักสีเพลิง ถือปืนใหญ่ที่สลักอักขระเรืองแสง กระสุนทุกนัดสลักด้วยมือ และอักขระทุกตัวมีเรื่องเล่าที่เขาอยากเล่าให้ฟังเหลือเกิน',
  'A one-eyed dwarven sharpshooter with a scoped long rifle and a coat full of gadgets. Forty years of wars and he still never misses. He talks to his drones. They do not talk back. Yet.':
    'พลแม่นปืนคนแคระตาเดียว ถือไรเฟิลลำกล้องยาวติดกล้องเล็ง เสื้อคลุมเต็มไปด้วยอุปกรณ์กล ผ่านสงครามมาสี่สิบปีแต่ยังไม่เคยยิงพลาด เขาชอบคุยกับโดรนของตัวเอง โดรนยังไม่เคยตอบ... ก็ยังนะ',
  'Crown Jewel': 'อัญมณีแห่งมงกุฎ',
  'Every 4th blunderbuss blast is a Royal Shot: +60% damage and the golden pellets pierce one extra monster':
    'ทุกการยิงปืนปากแตรครั้งที่ 4 เป็น "กระสุนหลวง": ดาเมจ +60% และลูกปรายทองคำทะลุมอนสเตอร์ได้เพิ่มอีก 1 ตัว',
  'Rune Brand': 'ตราอักขระ',
  'His hits brand monsters with a glowing rune; the 3rd rune detonates for 30 dmg in a small burst (r 100)':
    'การโจมตีของเขาประทับอักขระเรืองแสงบนตัวมอนสเตอร์ อักขระตัวที่ 3 จะระเบิด ดาเมจ 30 เป็นวงเล็ก (r 100)',
  'Deadeye': 'ตาเหยี่ยว',
  'His rifle shots that hit monsters more than 450 px away are always CRITICAL': 'กระสุนไรเฟิลที่ยิงโดนมอนสเตอร์ไกลเกิน 450 px ติดคริติคอลเสมอ',
  'Royal Blunderbuss': 'ปืนปากแตรหลวง',
  'A blast of 5 golden pellets in a 24° fan: 7 dmg each (35 point-blank), 560 px, light knockback.':
    'ยิงลูกปรายทองคำ 5 ลูกเป็นรูปพัด 24°: ลูกละ 7 ดาเมจ (ระยะประชิดรวม 35) ระยะ 560 px ผลักกระเด็นเล็กน้อย',
  'Mountain Breaker': 'ทลายขุนเขา',
  'A point-blank royal slug: a golden cone blast (80°, 330 px) deals 48 dmg, knocks monsters far back and stuns them for 1 s. The recoil slides Durgan 130 px backwards.':
    'ยิงกระสุนหลวงระยะเผาขน: แรงระเบิดทองคำรูปกรวย (80°, 330 px) ดาเมจ 48 ผลักมอนสเตอร์กระเด็นไกลและทำให้มึน 1 วิ. แรงถีบส่ง Durgan ถอยหลัง 130 px',
  'King of the Mountain': 'ราชาแห่งขุนเขา',
  'Slams the ground: a ring of crystal-gold spires erupts around him (r 280) for 80 dmg, knockback and a 1.2 s stun. Then he is the Mountain King for 7 s: 35% less damage taken, +35% attack speed, and every blast is a Royal Shot.':
    'กระแทกพื้น: แท่งคริสตัลทองคำผุดขึ้นเป็นวงรอบตัว (r 280) ดาเมจ 80 ผลักกระเด็นและทำให้มึน 1.2 วิ. จากนั้นกลายเป็นราชาขุนเขา 7 วิ.: รับดาเมจลดลง 35% ความเร็วโจมตี +35% และทุกนัดเป็นกระสุนหลวง',
  'Rune Shot': 'กระสุนอักขระ',
  'A glowing rune-carved slug: 17 dmg and knockback; it brands the monster it hits.': 'กระสุนสลักอักขระเรืองแสง: ดาเมจ 17 และผลักกระเด็น ประทับอักขระบนมอนสเตอร์ที่โดน',
  'Thunder Rune': 'อักขระอัสนี',
  'A thunder-rune shell: 34 dmg and a 0.5 s stun, then cyan lightning chains to 4 more monsters nearby (260 px, -15% per jump). Every monster struck is branded.':
    'กระสุนอักขระอัสนี: ดาเมจ 34 และมึน 0.5 วิ. จากนั้นสายฟ้าสีฟ้ากระโดดต่อไปอีก 4 ตัวที่อยู่ใกล้ (260 px, ลดลง 15% ต่อการกระโดด) มอนสเตอร์ทุกตัวที่โดนจะถูกประทับอักขระ',
  'Rune of Ruin': 'อักขระแห่งหายนะ',
  'Engraves a giant rune circle at the aim point (r 270): it pulls monsters in and slows them 50% for 1.2 s, then erupts in pillars of rune-light for 110 dmg and a 1 s stun, detonating every rune brand inside. The circle glows for 3 s (counts as light).':
    'สลักวงอักขระยักษ์ที่จุดเล็ง (r 270): ดูดมอนสเตอร์เข้าหาและทำให้ช้าลง 50% เป็นเวลา 1.2 วิ. จากนั้นระเบิดเป็นเสาแสงอักขระ ดาเมจ 110 และมึน 1 วิ. จุดระเบิดตราอักขระทุกอันในวง วงยังเรืองแสงต่ออีก 3 วิ. (นับเป็นพื้นที่แสง)',
  'Long Rifle': 'ไรเฟิลลำกล้องยาว',
  'A fast scoped rifle shot: 20 dmg, very long range (1150 px), knockback.': 'ยิงไรเฟิลติดกล้องเล็งความเร็วสูง: ดาเมจ 20 ระยะไกลมาก (1150 px) ผลักกระเด็น',
  'Sentry Turret': 'ป้อมปืนยาม',
  'Deploys a brass sentry turret beside him. It locks onto monsters within 500 px and fires a glowing bolt every 0.5 s (8 dmg) for 12 s. Up to 2 turrets at once (a 3rd replaces the oldest).':
    'ตั้งป้อมปืนทองเหลืองข้างตัว ล็อกเป้ามอนสเตอร์ในระยะ 500 px และยิงกระสุนเรืองแสงทุก 0.5 วิ. (ดาเมจ 8) นาน 12 วิ. ตั้งได้พร้อมกันสูงสุด 2 ป้อม (ป้อมที่ 3 จะแทนที่ป้อมเก่าสุด)',
  'Orb Drones': 'โดรนลูกแก้ว',
  'Launches 2 flying orb drones that circle Harok for 20 s. Each fires a glowing laser at a monster within 520 px every 0.55 s: 9 dmg, piercing everything along the beam.':
    'ปล่อยโดรนลูกแก้ว 2 ตัวบินวนรอบ Harok นาน 20 วิ. แต่ละตัวยิงเลเซอร์เรืองแสงใส่มอนสเตอร์ในระยะ 520 px ทุก 0.55 วิ.: ดาเมจ 9 ทะลุทุกอย่างตามแนวลำแสง',

  // ---------------------------------------------------------------- V9 camp chatter (scenes/hub_npc.js LINES.<id>.idle; greetings are in th_voice.js NAMED)
  'If anyone sees Grumbo, tell him... nothing. The king says nothing.': 'ถ้าใครเจอ Grumbo บอกเขาว่า... ไม่มีอะไร องค์ราชาไม่มีอะไรจะพูด',
  'This camp has no stairs. Finally, a kingdom worth ruling.': 'ค่ายนี้ไม่มีบันได ในที่สุดก็เจออาณาจักรที่คู่ควรแก่การปกครอง',
  'I have decreed the training dummy a knight. It has served bravely.': 'ข้ามีพระราชโองการแต่งตั้งหุ่นฝึกซ้อมเป็นอัศวิน มันรับใช้อย่างกล้าหาญ',
  'In my book I ruled for a hundred chapters. Here: chapter one.': 'ในหนังสือของข้า ข้าครองบัลลังก์มาร้อยบท ที่นี่เพิ่งบทที่หนึ่ง',
  'I carved a rune into the training dummy. Now it whistles when you hit it!': 'ข้าสลักอักขระลงบนหุ่นฝึกซ้อม ตอนนี้มันผิวปากทุกครั้งที่โดนตี!',
  'Thorgar says runes are just fancy boom. He is not wrong.': 'Thorgar บอกว่าอักขระก็แค่ระเบิดแบบหรู ๆ เขาก็พูดไม่ผิดหรอก',
  'Arcadus books have tiny runes in the margins!': 'หนังสือใน Arcadus มีอักขระจิ๋วตามขอบหน้า!',
  'The Sun Rune beat me again. Ten years and counting!': 'อักขระตะวันชนะข้าอีกแล้ว สิบปีและยังนับต่อไป!',
  'Garrick wanted proof I never miss. I shot his hat off.': 'Garrick อยากได้หลักฐานว่าฉันไม่เคยพลาด ฉันเลยยิงหมวกเขาหลุด',
  'That training dummy stands straighter than half the recruits I trained.': 'หุ่นฝึกซ้อมตัวนั้นยืนตรงกว่าทหารใหม่ครึ่งหนึ่งที่ฉันเคยฝึกอีก',
  'Bolt and Rivet found a suspicious rock. It was a rock.': 'Bolt กับ Rivet เจอก้อนหินน่าสงสัย ปรากฏว่าเป็นก้อนหิน',
  'In my book, the war never ended. I like this one better.': 'ในหนังสือของฉัน สงครามไม่เคยจบ ฉันชอบเล่มนี้มากกว่า',
};
export default DICT;
