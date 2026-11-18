// Thai for hero skill names + descriptions that had none (2026-10-28, user: "เพิ่มคำแปลไทยชื่อสกิล คำอธิบาย และชื่อค่าพลังที่ยังขาดให้ครบ"), part 2.
// Keys = the exact English strings from data/heroes.js (skills.js heroSkills). Hero names stay in Latin script.
const DICT = {
  // ---------------------------------------------------------------- zhugeliang (ขงเบ้ง)
  'Calls a violent storm over the whole room for 20 s. Every 2 s lightning strikes EVERY monster for INT/2 damage that pierces everything (no armour, block or crit). While the storm lasts all monsters are slowed by 25% and blinded: each of their attacks has a 25% chance to miss. Casting again refreshes the storm.':
    'เรียกพายุกระหน่ำปกคลุมทั้งห้องนาน 20 วิ ทุก 2 วิ สายฟ้าจะฟาดมอนสเตอร์ทุกตัว สร้างดาเมจ INT/2 แบบทะลุทุกอย่าง (ไม่สนเกราะ การบล็อก หรือคริติคอล) ระหว่างที่พายุยังอยู่ มอนสเตอร์ทั้งหมดจะช้าลง 25% และตาพร่ามัว: ทุกการโจมตีของพวกมันมีโอกาส 25% ที่จะพลาด ร่ายซ้ำเพื่อรีเฟรชพายุ',

  // ---------------------------------------------------------------- dianwei (เตียนอุย)
  'Twin Axe Chop': 'ขวานคู่สับฟัน',
  'Axe chops in front (120°, 120 px): 18 dmg, twice (one from each axe).': 'สับขวานไปข้างหน้า (120°, 120 px): 18 ดาเมจ สองครั้ง (ขวานละหนึ่งครั้ง)',
  'Iron Guard': 'ป้อมเหล็กพิทักษ์',
  'For 12 s every ally within 450 px (him included): +10% DEF, +20 BLOCK (20% chance to block a hit) and heals 1% of max HP every 3 s.':
    'นาน 12 วิ เพื่อนร่วมทีมทุกคนในระยะ 450 px (รวมตัวเขาเอง): DEF +10% บล็อก +20 (โอกาส 20% ที่จะบล็อกการโจมตี) และฟื้น HP 1% ของ HP สูงสุดทุก 3 วิ',
  'Triple Cleave': 'สามขวานผ่าศึก',
  'Dash to the target and cleave it 3 times: each hit 40 + 4 × STR damage; the first hit stuns it for 1.5 s.':
    'พุ่งเข้าหาเป้าหมายแล้วฟันใส่ 3 ครั้ง: แต่ละครั้งสร้างดาเมจ 40 + 4 × STR ครั้งแรกจะสตันเป้าหมาย 1.5 วิ',
  'Twin Axes': 'ขวานคู่ประจำกาย',
  'An axe in each hand: every basic attack hits twice.': 'ถือขวานไว้ทั้งสองมือ: การโจมตีปกติทุกครั้งโดนสองครั้ง',

  // ---------------------------------------------------------------- huojun (งักจุ้น)
  'A quick single arrow (880 px): 14 dmg. Under Tide Quiver it is a glowing water arrow.':
    'ยิงลูกธนูเร็วหนึ่งดอก (880 px): 14 ดาเมจ ระหว่างกระบอกธนูกระแสน้ำ จะกลายเป็นธนูน้ำเรืองแสง',
  'Tide Quiver': 'กระบอกธนูกระแสน้ำ',
  'For 6 s his arrows turn into glowing WATER arrows: every hit has a 50% chance to add 1 WET level (it stacks). He also shoots one water arrow at once.':
    'นาน 6 วิ ลูกธนูของเขากลายเป็นธนูน้ำเรืองแสง: ทุกครั้งที่โดนมีโอกาส 50% เพิ่มสถานะเปียก 1 ระดับ (ซ้อนได้) และยิงธนูน้ำออกไปหนึ่งดอกทันที',
  'A giant water arrow becomes a rushing wave down a long line (1100 x 160 px): every foe in it takes heavy damage and gets 2 WET levels.':
    'ธนูน้ำยักษ์กลายเป็นคลื่นซัดไปตามแนวยาว (1100 x 160 px): ศัตรูทุกตัวในแนวรับดาเมจหนักและติดสถานะเปียก 2 ระดับ',
  'River Calm': 'สายน้ำสงบนิ่ง',

  // ---------------------------------------------------------------- guojia (กุยแก)
  'Frost Bolt': 'ลูกศรน้ำแข็ง',
  'A small bolt of magic from his fan (760 px): 13 magic dmg.': 'ยิงลูกเวทเล็ก ๆ จากพัด (760 px): 13 ดาเมจเวท',
  'Avalanche Snowball': 'ก้อนหิมะถล่มทลาย',
  'A snowball rolls forward 600 px, growing from small to huge (it bowls over every foe in its way), then EXPLODES (r 200): every foe there takes heavy magic damage and has a 50% chance to be FROZEN for 2 s.':
    'ก้อนหิมะกลิ้งไปข้างหน้า 600 px ขยายจากเล็กจนใหญ่มหึมา (ชนกระเด็นศัตรูทุกตัวที่ขวางทาง) แล้วระเบิด (รัศมี 200): ศัตรูทุกตัวในบริเวณรับดาเมจเวทหนัก และมีโอกาส 50% ถูกแช่แข็ง 2 วิ',
  'Eternal Winter': 'เหมันต์นิรันดร์',
  'Calls heavy snow over the whole room for 15 s (like the East Wind). Every 1.5 s every foe takes INT/2 damage that pierces everything (no armour, block or crit), is SLOWED by 30% and has a 20% chance to be FROZEN for 1.5 s. Casting again refreshes the winter.':
    'เรียกหิมะตกหนักทั่วทั้งห้องนาน 15 วิ (คล้ายลมบูรพา) ทุก 1.5 วิ ศัตรูทุกตัวรับดาเมจ INT/2 แบบทะลุทุกอย่าง (ไม่สนเกราะ การบล็อก หรือคริติคอล) ช้าลง 30% และมีโอกาส 20% ถูกแช่แข็ง 1.5 วิ ร่ายซ้ำเพื่อรีเฟรชฤดูหนาว',
  'Cold Insight': 'ปัญญาเยือกเย็น',

  // ---------------------------------------------------------------- zhugejin (จูกัดกิ๋น)
  'Star Spark': 'ประกายดารา',
  'A small bolt of magic from his iron fan (760 px): 13 magic dmg.': 'ยิงลูกเวทเล็ก ๆ จากพัดเหล็ก (760 px): 13 ดาเมจเวท',
  'Shooting Star': 'ดาวตกพุ่งทะยาน',
  'Snaps his fan and launches a big twinkling star that flies far (900 px) through every foe on the line: magic damage to each, and a 50% chance to STUN it for 2 s.':
    'สะบัดพัดปล่อยดาวดวงใหญ่ระยิบระยับพุ่งไปไกล (900 px) ทะลุศัตรูทุกตัวในแนว: สร้างดาเมจเวทแก่แต่ละตัว และมีโอกาส 50% ที่จะสตัน 2 วิ',
  'Falling Constellation': 'กลุ่มดาวร่วงหล่น',
  'A constellation of glowing stars lights up on the ground at the aim point (r 230, up to 720 px away) for 3 s: every 0.5 s every foe inside takes magic damage, and each one has a 50% chance to be dazed (STUN) for 3 s.':
    'กลุ่มดาวเรืองแสงสว่างขึ้นบนพื้น ณ จุดที่เล็ง (รัศมี 230 ไกลสุด 720 px) นาน 3 วิ: ทุก 0.5 วิ ศัตรูทุกตัวในวงรับดาเมจเวท และแต่ละตัวมีโอกาส 50% ที่จะมึนงง (สตัน) 3 วิ',
  'Honest Envoy': 'ทูตผู้ซื่อตรง',

  // ---------------------------------------------------------------- sunce (ซุนเซ็ก)
  "Tiger's Spirit": 'วิญญาณพยัคฆ์',
  'A glowing tiger head roars out of him: +25% physical damage and +15% attack speed for 10 s.':
    'หัวเสือเรืองแสงคำรามออกมาจากตัวเขา: ดาเมจกายภาพ +25% และความเร็วโจมตี +15% นาน 10 วิ',
  'Tiger Comet Shot': 'ศรพยัคฆ์ดาวหาง',
  'Charges his great bow for 3 s, then fires a glowing spirit tiger that rockets 1100 px forward (width 160) through every foe on the line: huge damage, and they are blasted away.':
    'ง้างคันธนูใหญ่ชาร์จพลัง 3 วิ แล้วยิงวิญญาณเสือเรืองแสงพุ่งไปข้างหน้า 1100 px (กว้าง 160) ทะลุศัตรูทุกตัวในแนว: ดาเมจมหาศาล และกระเด็นออกไป',
  'Little Conqueror': 'ฌ้อปาอ๋องน้อย',

  // ---------------------------------------------------------------- sunjian (ซุนเกี๋ยน)
  'Sabre Slash': 'ดาบโค้งฟันฉับ',
  'Heavy sabre slashes in front (120°, 125 px): 20 dmg.': 'ฟันดาบโค้งหนักหน่วงไปข้างหน้า (120°, 125 px): 20 ดาเมจ',
  "Tiger's Roar": 'พยัคฆ์คำราม',
  'A glowing tiger aura bursts out of him: every foe within 320 px is dragged toward him, takes damage and is held in place (ROOT) for 3 s.':
    'ออร่าเสือเรืองแสงระเบิดออกจากตัวเขา: ศัตรูทุกตัวในระยะ 320 px ถูกดึงเข้าหาเขา รับดาเมจ และถูกตรึงอยู่กับที่ 3 วิ',
  'Tiger Whirlwind': 'พยัคฆ์หมุนพายุ',
  'Spins with tremendous force, his glowing sabre cutting all around him 6 times (r 200); the last spin hits twice as hard and blasts foes away.':
    'หมุนตัวด้วยพลังมหาศาล ดาบโค้งเรืองแสงฟันรอบตัว 6 ครั้ง (รัศมี 200) รอบสุดท้ายแรงเป็นสองเท่าและซัดศัตรูกระเด็น',
  'Jiangdong Tiger': 'พยัคฆ์กังตั๋ง',
  'His big war tiger fights at his side: claws foes near him, takes 25% of his damage and pounces on the nearest foe for a 1 s stun every 7 s.':
    'เสือศึกตัวใหญ่ร่วมรบเคียงข้าง: ตะปบศัตรูรอบตัวเขา รับดาเมจแทนเขา 25% และกระโจนใส่ศัตรูที่ใกล้ที่สุดให้สตัน 1 วิ ทุก 7 วิ',

  // ---------------------------------------------------------------- lubu2 (ลิโป้)
  'Phantom Steed Thrust': 'ทวนอาชาภูตพุ่งทะลวง',
  'Lunges forward and thrusts his halberd; a glowing horse of light gallops out of the tip 520 px along the lane: every foe in it takes 30 dmg and has a 20% chance to be stunned for 1.2 s.':
    'พุ่งไปข้างหน้าแล้วแทงง้าว ม้าแสงเรืองรองควบออกจากปลายง้าวไกล 520 px ตามแนว: ศัตรูทุกตัวในแนวรับ 30 ดาเมจ และมีโอกาส 20% ถูกสตัน 1.2 วิ',
  'Rides his glowing red steed Red Hare for 10 s: horse and rider glow, +20% move speed and +20% attack damage, immune to slows, tramples every foe he runs through.':
    'ขี่ม้าเซ็กเธาว์สีแดงเรืองแสงนาน 10 วิ: ทั้งม้าและผู้ขี่เปล่งแสง ความเร็วเคลื่อนที่ +20% และดาเมจโจมตี +20% ไม่ติดช้าลง และเหยียบศัตรูทุกตัวที่วิ่งผ่าน',
  'Demon of the Field': 'อสูรแห่งสนามรบ',
  'When he enters a fight every foe is terrified for 1.5 s (bosses only stagger) and a purple-black smoke covers the field for 20 s: every second each foe takes 0.5 x his STR damage.':
    'เมื่อเข้าสู่การต่อสู้ ศัตรูทุกตัวหวาดกลัว 1.5 วิ (บอสแค่เซ) และควันม่วงดำปกคลุมสนามนาน 20 วิ: ทุกวินาทีศัตรูแต่ละตัวรับดาเมจ 0.5 x STR ของเขา',

  // ---------------------------------------------------------------- dongzhuo (ตั๋งโต๊ะ)
  'Great Sword Cleave': 'ดาบใหญ่ผ่าศึก',
  'A heavy great-sword cleave in front (140°, 150 px): 24 dmg.': 'ฟันดาบใหญ่หนักหน่วงไปข้างหน้า (140°, 150 px): 24 ดาเมจ',
  'Golden Bait': 'เหยื่อทองล่อใจ',
  'Throws a pouch of glowing gold coins at the aim point (up to 520 px): every foe within 170 px takes 14 dmg and is LURED for 3 s - it runs to the coins and stands there grabbing gold, unable to attack (bosses 1 s).':
    'โยนถุงเหรียญทองเรืองแสงไปยังจุดที่เล็ง (ไกลสุด 520 px): ศัตรูทุกตัวในระยะ 170 px รับ 14 ดาเมจ และถูกล่อ 3 วิ - วิ่งไปที่กองเหรียญแล้วยืนเก็บทองอยู่ตรงนั้น โจมตีไม่ได้ (บอส 1 วิ)',
  "Tyrant's Quake": 'ทรราชเขย่าปฐพี',
  'Slams his huge sword into the ground with all his weight: every foe within 240 px takes 70 dmg and has a 50% chance to be STUNNED for 2 s.':
    'ทุ่มดาบยักษ์ลงพื้นด้วยน้ำหนักทั้งตัว: ศัตรูทุกตัวในระยะ 240 px รับ 70 ดาเมจ และมีโอกาส 50% ถูกสตัน 2 วิ',
  "Tyrant's Bulk": 'ร่างอ้วนทรราช',
  'His huge body shrugs off blows: -10% damage taken.': 'ร่างมหึมาสลัดแรงกระแทกทิ้ง: ดาเมจที่ได้รับ -10%',

  // ---------------------------------------------------------------- zhangbao2 (เตียวเปา)
  'War Cry': 'เสียงโห่ศึก',
  'A mighty roar: he and every ally within 600 px get +25% physical damage and +25% attack speed for 10 s.':
    'คำรามก้อง: ตัวเขาและเพื่อนร่วมทีมทุกคนในระยะ 600 px ได้ดาเมจกายภาพ +25% และความเร็วโจมตี +25% นาน 10 วิ',
  'Shadow Legion': 'กองทัพเงา',
  'Three shadow copies of him split off for 10 s: each runs to the nearest foe and stabs it on its own (12 dmg every 0.6 s). They cannot be hit.':
    'แยกร่างเงาออกมาสามร่างนาน 10 วิ: แต่ละร่างวิ่งไปหาศัตรูที่ใกล้ที่สุดแล้วแทงเอง (12 ดาเมจ ทุก 0.6 วิ) ร่างเงาไม่สามารถถูกโจมตีได้',
  'Tiger Blood': 'สายเลือดพยัคฆ์',

  // ---------------------------------------------------------------- chengong (ตันก๋ง)
  'A small bolt of magic from his staff (760 px): 13 magic dmg.': 'ยิงลูกเวทเล็ก ๆ จากไม้เท้า (760 px): 13 ดาเมจเวท',
  'Traps the foe nearest the aim (up to 650 px) in a glowing sphere of water for 3 s: 30 magic dmg (x 1 + INT/2 %), it is WET and cannot move or act (bosses 1 s).':
    'ขังศัตรูที่ใกล้จุดเล็งที่สุด (ไกลสุด 650 px) ไว้ในลูกบอลน้ำเรืองแสงนาน 3 วิ: 30 ดาเมจเวท (x 1 + INT/2 %) ติดสถานะเปียก และขยับหรือทำอะไรไม่ได้ (บอส 1 วิ)',
  "Heaven's Rain": 'ฝนสวรรค์',
  'Calls a heavy rain over the room for 15 s: every 1.5 s every foe takes INT/2 damage that pierces everything (no armour, block or crit), gets WET and is slowed 10%. One team storm at a time.':
    'เรียกฝนตกหนักทั่วห้องนาน 15 วิ: ทุก 1.5 วิ ศัตรูทุกตัวรับดาเมจ INT/2 แบบทะลุทุกอย่าง (ไม่สนเกราะ การบล็อก หรือคริติคอล) ติดสถานะเปียก และช้าลง 10% ทั้งทีมมีพายุได้ทีละหนึ่งลูก',
  'Still Water': 'น้ำนิ่งไหลลึก',
  'Skill cooldown -15%.': 'คูลดาวน์สกิล -15%',

  // ---------------------------------------------------------------- guanping (กวนเป๋ง)
  'Glaive Sweep': 'ง้าวกวาดศึก',
  'A wide guandao sweep in front (170°, 190 px): 16 dmg.': 'กวาดง้าวกวนเต้าเป็นวงกว้างไปข้างหน้า (170°, 190 px): 16 ดาเมจ',
  'Silent Mist': 'หมอกใบ้',
  'A wide glowing green smoke cloud (radius 280) surrounds him and moves with him for 10 s: every foe inside is SILENCED for as long as it stays in.':
    'กลุ่มควันสีเขียวเรืองแสงวงกว้าง (รัศมี 280) ล้อมรอบตัวเขาและเคลื่อนตามไปนาน 10 วิ: ศัตรูทุกตัวที่อยู่ข้างในติดใบ้ตลอดเวลาที่ยังอยู่ในควัน',
  'Dragon Cyclone': 'มังกรพายุหมุน',
  'Whirls his glaive for 8 s (he can still walk): every 0.4 s every foe within 190 px takes 12 damage, each hit with a 30% chance of +1 BLEED.':
    'หมุนง้าวนาน 8 วิ (ยังเดินได้): ทุก 0.4 วิ ศัตรูทุกตัวในระยะ 190 px รับ 12 ดาเมจ แต่ละครั้งมีโอกาส 30% เพิ่มเลือดไหล +1',
  "Father's Shield": 'โล่แห่งบิดา',
  'Trained by Guan Yu himself: -10% damage taken.': 'ฝึกฝนโดย Guan Yu ด้วยตัวเอง: ดาเมจที่ได้รับ -10%',

  // ---------------------------------------------------------------- jiaxu (กาเซี่ยง)
  'Venom Bolt': 'ลูกเวทพิษ',
  'A small bolt of poison magic from his skull staff (760 px): 13 magic dmg.': 'ยิงลูกเวทพิษเล็ก ๆ จากไม้เท้ากะโหลก (760 px): 13 ดาเมจเวท',
  'Venom Ray': 'ลำแสงพิษ',
  'Fires a glowing green-purple poison beam forward (650 px, width 90): every foe in it takes 24 magic dmg (x 1 + INT/2 %) and 3 POISON levels.':
    'ยิงลำแสงพิษสีเขียวม่วงเรืองแสงไปข้างหน้า (650 px, กว้าง 90): ศัตรูทุกตัวในแนวรับ 24 ดาเมจเวท (x 1 + INT/2 %) และพิษ 3 ระดับ',
  'Plague Seed': 'เมล็ดโรคระบาด',
  'A toxic burst at the aim (up to 600 px, radius 220): every foe there takes 30 magic dmg (x 1 + INT/2 %) and 3 POISON levels and carries a plague seed; after 10 s (or when it dies) the seed bursts, dealing 30 dmg and 3 POISON levels to every other foe within 200 px.':
    'ระเบิดพิษ ณ จุดที่เล็ง (ไกลสุด 600 px รัศมี 220): ศัตรูทุกตัวในบริเวณรับ 30 ดาเมจเวท (x 1 + INT/2 %) และพิษ 3 ระดับ พร้อมถูกฝังเมล็ดโรคระบาด หลัง 10 วิ (หรือเมื่อมันตาย) เมล็ดจะแตกออก สร้าง 30 ดาเมจ และพิษ 3 ระดับ แก่ศัตรูตัวอื่นทุกตัวในระยะ 200 px',
  'Cold Cunning': 'เล่ห์กลเลือดเย็น',

  // ---------------------------------------------------------------- huanggai (อุยกาย)
  'Club Smash': 'กระบองทุบศึก',
  'A heavy war-club smash in front (140°, 150 px): 24 dmg.': 'ทุบกระบองศึกหนักหน่วงไปข้างหน้า (140°, 150 px): 24 ดาเมจ',
  'Bitter Flesh': 'ยอมเจ็บกายลวงศึก',
  'For 12 s he takes 50% of every hit on allies within 280 px into his own body, and heals 1% max HP every 2 s.':
    'นาน 12 วิ เขารับดาเมจ 50% ของทุกการโจมตีที่เพื่อนร่วมทีมในระยะ 280 px โดน เข้าตัวเอง และฟื้น HP 1% ของ HP สูงสุดทุก 2 วิ',
  'Fire Ship Smash': 'เรือไฟทลายทัพ',
  'Slams his club forward: a fiery shockwave rolls 300 px ahead, every foe hit takes 55 dmg and is STUNNED for 3 s (bosses 1.5 s).':
    'ฟาดกระบองไปข้างหน้า: คลื่นกระแทกเพลิงพุ่งไป 300 px ศัตรูทุกตัวที่โดนรับ 55 ดาเมจ และถูกสตัน 3 วิ (บอส 1.5 วิ)',
  'Years of scars: -10% damage taken.': 'แผลเป็นจากศึกนับปี: ดาเมจที่ได้รับ -10%',

  // ---------------------------------------------------------------- yuanshang (อ้วนซง)
  "Heir's Blaze": 'เพลิงทายาท',
  'For 12 s: +15% damage and +15% attack speed, and every hit has a 30% chance to set the foe on FIRE (BURN).':
    'นาน 12 วิ: ดาเมจ +15% และความเร็วโจมตี +15% ทุกครั้งที่โจมตีโดนมีโอกาส 30% ทำให้ศัตรูติดไฟ (เผาไหม้)',
  'Silent Shadow': 'เงาไร้เสียง',
  'Vanishes for 10 s (targeted attacks miss him; area attacks hit + reveal him); every hit he lands SILENCES the foe for 3 s - keep cutting and they stay silenced.':
    'หายตัวนาน 10 วิ (การโจมตีแบบเล็งเป้าจะพลาด สกิลหมู่จะโดนและเผยตัวเขา) ทุกครั้งที่โจมตีโดนจะทำให้ศัตรูติดใบ้ 3 วิ - ฟันต่อเนื่องไว้ ศัตรูก็จะใบ้ต่อไป',
  'Noble Armour': 'เกราะขุนนาง',
  'The finest armour of the north: -10% damage taken.': 'เกราะชั้นเลิศแห่งแดนเหนือ: ดาเมจที่ได้รับ -10%',

  // ---------------------------------------------------------------- zangba (จงป้า)
  "Bandit King's Rush": 'จ้าวโจรบุกตะลุย',
  'For 12 s: +15% physical damage and +15% move speed.': 'นาน 12 วิ: ดาเมจกายภาพ +15% และความเร็วเคลื่อนที่ +15%',
  'Demon Fangs': 'เขี้ยวอสูร',
  'Giant glowing demon fangs burst out of the ground at the aim (up to 550 px): every foe within 200 px takes 55 dmg, is STUNNED for 2 s and gets BLEED +3 levels.':
    'เขี้ยวอสูรยักษ์เรืองแสงพุ่งขึ้นจากพื้น ณ จุดที่เล็ง (ไกลสุด 550 px): ศัตรูทุกตัวในระยะ 200 px รับ 55 ดาเมจ ถูกสตัน 2 วิ และติดเลือดไหล +3 ระดับ',
  'Mountain Bandit': 'โจรภูเขา',
  'Raised in the wild hills: -10% damage taken.': 'เติบโตในขุนเขาป่าเถื่อน: ดาเมจที่ได้รับ -10%',

  // ---------------------------------------------------------------- gaoshun (โกซุ่น)
  "Trap-Breaker's Shadow": 'เงาทัพทะลวงค่าย',
  'Vanishes for 8 s (targeted attacks miss him; area attacks hit + reveal him) and moves 15% faster.':
    'หายตัวนาน 8 วิ (การโจมตีแบบเล็งเป้าจะพลาด สกิลหมู่จะโดนและเผยตัวเขา) และเคลื่อนที่เร็วขึ้น 15%',
  'Black Steed': 'อาชาทมิฬ',
  'Rides a see-through glowing black spirit horse for 12 s: +20% attack speed, +20% physical damage, slows have no effect, and the horse tramples foes it runs into (25 dmg).':
    'ขี่ม้าวิญญาณสีดำโปร่งแสงเรืองรองนาน 12 วิ: ความเร็วโจมตี +20% ดาเมจกายภาพ +20% ไม่ติดช้าลง และม้าจะเหยียบศัตรูที่วิ่งชน (25 ดาเมจ)',
  'Trap-Breaker Drill': 'วินัยทัพทะลวงค่าย',
  'Iron discipline: -10% damage taken.': 'วินัยเหล็ก: ดาเมจที่ได้รับ -10%',

  // ---------------------------------------------------------------- lusu (โลซก)
  'Spider Snare': 'ใยแมงมุมพันธนา',
  'A glowing spider web spreads on the ground at the aim (up to 620 px, 180 px wide): every foe on it takes 22 magic dmg (x 1 + INT/2 %) and is ROOTED for 3 s - silk wraps their legs and they cannot walk.':
    'ใยแมงมุมเรืองแสงแผ่บนพื้น ณ จุดที่เล็ง (ไกลสุด 620 px กว้าง 180 px): ศัตรูทุกตัวบนใยรับ 22 ดาเมจเวท (x 1 + INT/2 %) และถูกตรึง 3 วิ - ใยพันขาจนเดินไม่ได้',
  'Poison Smoke': 'ควันพิษ',
  'He throws a smoke bomb at the aim (up to 600 px): every foe within 200 px takes 40 magic dmg (x 1 + INT/2 %) and is POISONED (3 stacks); the toxic cloud stays 5 s - every foe inside is SILENCED (walking out ends it) and gains +1 poison each second.':
    'ขว้างระเบิดควันไปยังจุดที่เล็ง (ไกลสุด 600 px): ศัตรูทุกตัวในระยะ 200 px รับ 40 ดาเมจเวท (x 1 + INT/2 %) และติดพิษ (3 ชั้น) กลุ่มควันพิษคงอยู่ 5 วิ - ศัตรูทุกตัวข้างในติดใบ้ (เดินออกไปจะหาย) และพิษเพิ่ม +1 ทุกวินาที',
  'Grand Alliance': 'พันธมิตรใหญ่',

  // ---------------------------------------------------------------- lijue (ลิฉุย)
  'One heavy musket ball (720 px): 16 dmg. Under Venom Rounds: a poison bullet (+1 poison every hit).':
    'ยิงกระสุนปืนคาบศิลาหนักหนึ่งนัด (720 px): 16 ดาเมจ ระหว่างกระสุนพิษ: เป็นกระสุนพิษ (พิษ +1 ทุกครั้งที่โดน)',
  'Venom Rounds': 'กระสุนพิษ',
  'For 8 s his bullets are glowing POISON bullets: every hit POISONS (100%), and he deals +15% attack damage.':
    'นาน 8 วิ กระสุนของเขากลายเป็นกระสุนพิษเรืองแสง: ทุกครั้งที่โดนจะติดพิษ (100%) และดาเมจโจมตี +15%',
  'Triple Venom': 'พิษสามนัด',
  'Fires 3 big glowing poison bullets along the aim: each hit deals 55 dmg (x 1 + DEX/2 %) and adds 3 poison stacks.':
    'ยิงกระสุนพิษเรืองแสงขนาดใหญ่ 3 นัดไปตามแนวเล็ง: แต่ละนัดสร้าง 55 ดาเมจ (x 1 + ความคล่องแคล่ว/2 %) และเพิ่มพิษ 3 ชั้น',
  'Long Barrel': 'ลำกล้องยาว',

  // ---------------------------------------------------------------- dongtuna (สุนา)
  'Axe Cleave': 'ขวานผ่าศึก',
  'A heavy battle-axe cleave in front (140°, 150 px): 22 dmg.': 'ฟันขวานศึกหนักหน่วงไปข้างหน้า (140°, 150 px): 22 ดาเมจ',
  'Call of the Wild': 'เสียงเรียกแห่งพงไพร',
  'A brown WILD BOAR and a brown WOLF come out of a glowing circle and fight beside him for 15 s, biting the foes near him.':
    'หมูป่าสีน้ำตาลและหมาป่าสีน้ำตาลออกมาจากวงแสง ร่วมรบเคียงข้างเขานาน 15 วิ กัดศัตรูที่อยู่ใกล้เขา',
  "Beast King's Roar": 'จ้าวสัตว์คำราม',
  'Beast Hide': 'หนังอสูรศิลา',
  'His hide turns hard as stone for 10 s: DEF and M.DEF +30%, but he walks 15% slower.': 'ผิวหนังแข็งดั่งหิน 10 วิ: เพิ่มพลังป้องกันกายภาพและเวท 30% แต่เดินช้าลง 15%',
  'A huge glowing roar shockwave rolls 600 px forward across a wide front: every foe it reaches takes 40 dmg and is STUNNED for 3 s.':
    'คลื่นเสียงคำรามเรืองแสงขนาดมหึมาซัดไปข้างหน้า 600 px เป็นแนวกว้าง: ศัตรูทุกตัวที่โดนรับ 40 ดาเมจ และถูกสตัน 3 วิ',
  'Skyclaw': 'กรงเล็บนภา',
  'Skyclaw, his eagle, flies at his shoulder and shoots a glowing golden feather at the nearest foe within 600 px every 1.2 s.':
    'กรงเล็บนภา อินทรีคู่ใจ บินเคียงไหล่และยิงขนนกสีทองเรืองแสงใส่ศัตรูที่ใกล้ที่สุดในระยะ 600 px ทุก 1.2 วิ',

  // ---------------------------------------------------------------- hejin (โฮจิ๋น)
  'Two pistol bullets (540 px): 8 dmg each. Under Storm Rounds: lightning bullets (+1 paralysis per hit).':
    'ยิงกระสุนปืนพกสองนัด (540 px): นัดละ 8 ดาเมจ ระหว่างกระสุนพายุ: เป็นกระสุนสายฟ้า (ชา +1 ทุกครั้งที่โดน)',
  'Storm Rounds': 'กระสุนพายุ',
  'For 8 s: +20% attack speed, +20% attack damage, and every bullet is a lightning bullet that PARALYSES.':
    'นาน 8 วิ: ความเร็วโจมตี +20% ดาเมจโจมตี +20% และกระสุนทุกนัดเป็นกระสุนสายฟ้าที่ทำให้ชา',
  'Chain Lightning': 'สายฟ้าลูกโซ่',
  'Fires one big lightning bullet: the first foe takes 60 dmg + paralysis, then the lightning jumps to up to 3 more foes nearby (220 px), 80% damage each jump.':
    'ยิงกระสุนสายฟ้าขนาดใหญ่หนึ่งนัด: ศัตรูตัวแรกรับ 60 ดาเมจ + ชา จากนั้นสายฟ้ากระโดดไปยังศัตรูใกล้เคียงอีกสูงสุด 3 ตัว (220 px) ดาเมจ 80% ต่อการกระโดดแต่ละครั้ง',

  // ---------------------------------------------------------------- dengmao (เต่งเม่า)
  'Turban Arrow': 'ศรโพกผ้าเหลือง',
  'One arrow (880 px): 14 dmg. While Fire Arrows is on it is a fire arrow that burns.':
    'ยิงลูกธนูหนึ่งดอก (880 px): 14 ดาเมจ ระหว่างศรเพลิง จะเป็นธนูไฟที่ทำให้เผาไหม้',
  'Fire Arrows': 'ศรเพลิง',
  'For 15 s his normal attacks become fire arrows: +25% range and a strong burn on every hit (12 dmg/s for 4 s).':
    'นาน 15 วิ การโจมตีปกติกลายเป็นธนูไฟ: ระยะ +25% และเผาไหม้รุนแรงทุกครั้งที่โดน (12 ดาเมจ/วิ นาน 4 วิ)',
  'Blazing Seeker': 'ศรเพลิงไล่ล่า',
  'A huge flaming arrow locks onto the foe nearest the aim point (up to 950 px) and curves after it: 85 dmg and a heavy burn (20 dmg/s for 5 s).':
    'ลูกธนูเพลิงยักษ์ล็อกเป้าศัตรูที่ใกล้จุดเล็งที่สุด (ไกลสุด 950 px) แล้วเลี้ยวตามไป: 85 ดาเมจ และเผาไหม้หนัก (20 ดาเมจ/วิ นาน 5 วิ)',
  'Hunter’s Eye': 'ตาพราน',

  // ---------------------------------------------------------------- yujin (อิกิ๋ม)
  'Sword Cut': 'ดาบฟันฉับ',
  'A sword slash in front (110°, 115 px): 16 dmg.': 'ฟันดาบไปข้างหน้า (110°, 115 px): 16 ดาเมจ',
  'Shield Quake': 'โล่เขย่าปฐพี',
  'He hurls his shield onto the aim point (up to 520 px): it slams the ground and every foe within 170 px takes 30 + 4 × DEF; each has a 25% chance to be STUNNED for 1.5 s.':
    'ขว้างโล่ไปยังจุดที่เล็ง (ไกลสุด 520 px): โล่กระแทกพื้น ศัตรูทุกตัวในระยะ 170 px รับดาเมจ 30 + 4 × DEF แต่ละตัวมีโอกาส 25% ถูกสตัน 1.5 วิ',
  'Iron Wall of Wei': 'กำแพงเหล็กวุย',
  'For 5 s every ally is IMMUNE to magic damage and heals 1% of max HP every second, and a little guardian bear cub stands by each of them: every hit has a 30% chance to be taken by the bear instead.':
    'นาน 5 วิ เพื่อนร่วมทีมทุกคนไม่รับดาเมจเวท และฟื้น HP 1% ของ HP สูงสุดทุกวินาที พร้อมลูกหมีผู้พิทักษ์ตัวน้อยยืนข้างทุกคน: ทุกการโจมตีมีโอกาส 30% ที่ลูกหมีจะรับแทน',
  'Golden Wolf': 'หมาป่าทอง',
  'Kinlang, a white wolf with golden streaks, fights at his side: bites foes near him, takes 25% of his damage and howls to stun the nearest foe for 1 s every 8 s.':
    'เจ้าคินหลาง หมาป่าขาวลายทองร่วมรบเคียงข้าง: กัดศัตรูรอบตัวเขา รับดาเมจแทนเขา 25% และหอนสตันศัตรูที่ใกล้ที่สุด 1 วิ ทุก 8 วิ',

  // ---------------------------------------------------------------- gunner (มือปืน)
  'Two bullets side by side (540 px): 8 dmg each.': 'ยิงกระสุนสองนัดคู่กัน (540 px): นัดละ 8 ดาเมจ',
  'Quick Draw': 'ชักปืนไว',
  'For 8 s: shoot 40% faster, bullets fly 50% farther and +15% crit chance.': 'นาน 8 วิ: ยิงเร็วขึ้น 40% กระสุนไปไกลขึ้น 50% และโอกาสคริติคอล +15%',
  'Bullet Storm': 'พายุกระสุน',
  'Spin and fire all around: 3 waves of bullets, each hits every foe within 260 px for 22 dmg.':
    'หมุนตัวยิงรอบทิศ: กระสุน 3 ระลอก แต่ละระลอกโดนศัตรูทุกตัวในระยะ 260 px สร้าง 22 ดาเมจ',
};
export default DICT;
