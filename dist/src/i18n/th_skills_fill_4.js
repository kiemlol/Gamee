// Thai for hero skill names + descriptions that had none (2026-10-28, user: "เพิ่มคำแปลไทยชื่อสกิล คำอธิบาย และชื่อค่าพลังที่ยังขาดให้ครบ"), part 4.
// Keys = the exact English strings from data/heroes.js (skills.js heroSkills). Hero names stay in Latin script.
const DICT = {
  // ---------------------------------------------------------------- jiangwei (Jiang Wei)
  'Lob a bomb at a foe (420 px): 14 dmg + splash.': 'โยนระเบิดใส่ศัตรู (420 px): 14 ดาเมจ + แรงระเบิดกระจาย',
  'Battle Plan': 'แผนศึกเกียงอุย',
  'For 10 s: +15% attack and the bomb toss reaches twice as far (840 px).': 'เป็นเวลา 10 วิ: พลังโจมตี +15% และโยนระเบิดได้ไกลขึ้นสองเท่า (840 px)',
  'Prism Thunderbomb': 'ระเบิดสายฟ้าเจ็ดสี',
  'Lob one huge glowing rainbow bomb at the foe group: 60 dmg to every foe within 200 px and they are all stunned for 2 s.': 'โยนระเบิดสายรุ้งเรืองแสงลูกยักษ์ใส่กลุ่มศัตรู: ศัตรูทุกตัวในระยะ 200 px รับ 60 ดาเมจ และติดสตันทั้งหมด 2 วิ',
  'Blast Splash': 'แรงระเบิดกระจาย',
  'A bomb that hits also blows up on the foes next to it (60% damage within 90 px).': 'ระเบิดที่โดนเป้าจะระเบิดใส่ศัตรูที่อยู่ข้าง ๆ ด้วย (ดาเมจ 60% ในระยะ 90 px)',

  // ---------------------------------------------------------------- hansui (หันซุย)
  'Piercing Shot': 'ศรทะลวงทัพ',
  'One great glowing arrow along the aim (1000 px): it flies THROUGH every foe in its way - each one takes heavy damage and is STUNNED for 2 s.': 'ยิงลูกศรเรืองแสงดอกใหญ่ไปตามทิศเล็ง (1000 px): ทะลุผ่านศัตรูทุกตัวที่ขวางทาง - แต่ละตัวรับดาเมจหนักและติดสตัน 2 วิ',
  'Iron Arrow Storm': 'พายุศรเหล็ก',
  'A circle (r 260) opens at the aim point (up to 760 px away) and 32 heavy iron arrows rain into it over 1.8 s: every foe hit is struck with FEAR level 3.': 'วงกลม (รัศมี 260) เปิดขึ้นที่จุดเล็ง (ไกลสุด 760 px) แล้วลูกศรเหล็กหนัก 32 ดอกโปรยลงมาภายใน 1.8 วิ: ศัตรูทุกตัวที่โดนติดหวาดกลัวระดับ 3',
  'Liang Marksman': 'มือธนูแห่งเหลียงโจว',

  // ---------------------------------------------------------------- zhangliao (เตียวเลี้ยว)
  'Black Dragon Charge': 'มังกรดำพุ่งทะยาน',
  'A glowing black dragon of violet energy rushes forward 760 px (width 150), piercing every foe: heavy damage and knockback.': 'มังกรดำเรืองแสงพลังสีม่วงพุ่งไปข้างหน้า 760 px (กว้าง 150) ทะลวงศัตรูทุกตัว: ดาเมจหนักและกระเด็นถอยหลัง',
  'Dragon Whirlwind': 'พายุหมุนมังกร',
  'He spins his black dragon glaive 4 times round himself (r 230): every spin hits every foe around him, the last spin hits harder and knocks them back.': 'หมุนง้าวมังกรดำรอบตัว 4 รอบ (รัศมี 230): ทุกรอบโจมตีศัตรูรอบตัวทุกตัว รอบสุดท้ายแรงกว่าและทำให้กระเด็นถอยหลัง',
  'Hefei Valor': 'ผู้กล้าแห่งหับป๋า',

  // ---------------------------------------------------------------- gongsungong (กองซุนกง)
  'Ice Lance Shot': 'หอกน้ำแข็งพุ่ง',
  'Hurls a spinning, glowing chunk of ice forward (800 px): the first foe it hits takes heavy magic damage and has a 20% chance to be FROZEN for 2 s.': 'ขว้างก้อนน้ำแข็งเรืองแสงหมุนติ้วไปข้างหน้า (800 px): ศัตรูตัวแรกที่โดนรับดาเมจเวทหนัก และมีโอกาส 20% ติดแช่แข็ง 2 วิ',
  'Frost Cyclone': 'พายุหมุนเหมันต์',
  'A glowing ice cyclone spins at the aim point (r 230, up to 720 px away) for 5 s, pulling foes in: every 0.5 s every foe inside takes magic damage, and each one has a 50% chance to be FROZEN for 2 s.': 'พายุน้ำแข็งเรืองแสงหมุนอยู่ที่จุดเล็ง (รัศมี 230 ไกลสุด 720 px) นาน 5 วิ ดูดศัตรูเข้าหา: ทุก 0.5 วิ ศัตรูทุกตัวข้างในรับดาเมจเวท และแต่ละตัวมีโอกาส 50% ติดแช่แข็ง 2 วิ',
  'Winter Calm': 'ใจสงบดั่งเหมันต์',

  // ---------------------------------------------------------------- sunquan (ซุนกวน)
  'Wu Sword Slash': 'ฟันดาบแห่งง่อ',
  'Sword slashes in front (120°, 125 px): 19 dmg.': 'ฟันดาบไปด้านหน้า (120°, 125 px): 19 ดาเมจ',
  'Tiger of Wu': 'พยัคฆ์แห่งง่อ',
  'A glowing spirit tiger charges out of his sword 720 px forward (width 150), piercing every foe on the way: heavy damage and knockback.': 'วิญญาณพยัคฆ์เรืองแสงพุ่งออกจากดาบไปข้างหน้า 720 px (กว้าง 150) ทะลวงศัตรูทุกตัวที่ขวางทาง: ดาเมจหนักและกระเด็นถอยหลัง',
  'Lord of the Southland': 'เจ้าแห่งกังตั๋ง',
  'He and every ally within 650 px get +30% PHYSICAL DEF and Block +20, and heal 1% of max HP every 2 s, for 10 s.': 'ตัวเขาและเพื่อนร่วมทีมทุกคนในระยะ 650 px ได้รับ DEF กายภาพ +30% และบล็อก +20 พร้อมฟื้น HP 1% ของ HP สูงสุดทุก 2 วิ นาน 10 วิ',
  'Royal Tiger Cub': 'ลูกเสือหลวง',
  'Hu, his little royal tiger cub, fights at his side: claws foes near him, takes 20% of his damage and pounces on the nearest foe for a 1 s stun every 7 s.': 'เจ้าหู ลูกเสือหลวงตัวน้อยต่อสู้อยู่เคียงข้าง: ข่วนศัตรูที่อยู่ใกล้ รับดาเมจแทนเขา 20% และกระโจนใส่ศัตรูที่ใกล้ที่สุดทำให้ติดสตัน 1 วิ ทุก 7 วิ',

  // ---------------------------------------------------------------- lumeng (ลิบอง)
  'Frost Mine Trap': 'กับระเบิดน้ำแข็ง',
  'Sets a hidden ice-mine TRAP in the ground just in front of him (it arms in 0.5 s, foes cannot see it). The first foe to walk onto it sets it off: an ice blast (r 140) hits every foe inside and FREEZES them all for 2 s. Up to 2 traps at once, each lasts 20 s.': 'วางกับดักระเบิดน้ำแข็งซ่อนไว้ใต้ดินตรงหน้า (พร้อมทำงานใน 0.5 วิ ศัตรูมองไม่เห็น) ศัตรูตัวแรกที่เหยียบจะทำให้มันระเบิด: แรงระเบิดน้ำแข็ง (รัศมี 140) โจมตีศัตรูทุกตัวข้างในและแช่แข็งทั้งหมด 2 วิ วางได้พร้อมกันสูงสุด 2 อัน แต่ละอันอยู่ได้ 20 วิ',
  'Blizzard Bombs': 'ระเบิดพายุหิมะ',
  'Hurls 3-5 glowing ice bombs one after another at random spots around the aim point: each blast (r 130) hits every foe inside, with a 50% chance to FREEZE each one for 2 s.': 'ขว้างระเบิดน้ำแข็งเรืองแสง 3-5 ลูกต่อเนื่องกันลงจุดสุ่มรอบจุดเล็ง: แต่ละแรงระเบิด (รัศมี 130) โจมตีศัตรูทุกตัวข้างใน และมีโอกาส 50% แช่แข็งแต่ละตัว 2 วิ',
  'Frost Splash': 'น้ำแข็งแตกกระจาย',

  // ---------------------------------------------------------------- lingtong (เล่งทอง)
  'Twin Dagger Slash': 'ฟันกริชคู่',
  'Quick dagger slashes in front: two hits, one from each dagger.': 'ฟันกริชรวดเร็วไปด้านหน้า: โจมตีสองครั้ง กริชละหนึ่งครั้ง',
  'Venom Flame Fangs': 'เขี้ยวพิษเพลิง',
  'Dashes onto the foe nearest the aim (up to 360 px) with a double X-slash. For 10 s every hit he lands has a 30% chance to POISON and a 30% chance to BURN, and he gets +20 Critical.': 'พุ่งเข้าหาศัตรูที่ใกล้จุดเล็งที่สุด (ไกลสุด 360 px) พร้อมฟันกากบาทสองชั้น เป็นเวลา 10 วิ ทุกการโจมตีที่โดนมีโอกาส 30% ติดพิษ และโอกาส 30% ติดเผาไหม้ และได้รับคริติคอล +20',
  'Vanishing Blade': 'ดาบหายตัว',
  'He vanishes for 10 s: physical and magic attacks aimed at him miss and foes lose him - only area attacks (physical or magic) still hit him and REVEAL him. For the whole 10 s: +20% physical damage and +20% attack speed.': 'หายตัวไป 10 วิ: การโจมตีกายภาพและเวทที่เล็งมาจะพลาดและศัตรูหาตัวไม่เจอ - มีเพียงสกิลหมู่ที่ยังโดนและทำให้เขาปรากฏตัว ตลอด 10 วิ: ดาเมจกายภาพ +20% และความเร็วโจมตี +20%',
  'A dagger in each hand: every basic attack hits twice.': 'ถือกริชมือละเล่ม: การโจมตีปกติทุกครั้งโดนสองครั้ง',

  // ---------------------------------------------------------------- yuanshao (อ้วนเสี้ยว)
  'Lob a bomb at a foe (420 px): 14 dmg.': 'โยนระเบิดใส่ศัตรู (420 px): 14 ดาเมจ',
  'Smoke Bomb Volley': 'ระดมระเบิดควัน',
  'Lobs 4 smoke bombs around the aim point (up to 520 px): each burst (r 110) hits every foe inside for 12 dmg and BLINDS them at level 3; the smoke stays 3 s and keeps everyone inside blind.': 'โยนระเบิดควัน 4 ลูกรอบจุดเล็ง (ไกลสุด 520 px): แต่ละลูก (รัศมี 110) ทำ 12 ดาเมจกับศัตรูทุกตัวข้างในและทำให้ตาบอดระดับ 3 ควันค้างอยู่ 3 วิ และทำให้ทุกคนข้างในยังตาบอดอยู่',
  "Lord's Guard": 'องครักษ์เจ้าเมือง',
  'For 12 s: heals 1% of his max HP every 2 s, Counter +50, Block +20, and +10% DEF and M.DEF.': 'เป็นเวลา 12 วิ: ฟื้น HP 1% ของ HP สูงสุดทุก 2 วิ สวนกลับ +50 บล็อก +20 และ DEF กับ M.DEF +10%',
  'Shadowwing': 'อีกาปีกเงา',
  'Shadowwing, his little black crow, flies at his shoulder and shoots a glowing dark feather at the nearest foe within 620 px every 1.1 s.': 'เจ้าปีกเงา อีกาดำตัวน้อยบินอยู่ข้างไหล่ ยิงขนนกมืดเรืองแสงใส่ศัตรูที่ใกล้ที่สุดในระยะ 620 px ทุก 1.1 วิ',

  // ---------------------------------------------------------------- yanliang (งันเหลียง)
  'Twin Katar Stab': 'แทงกาตาร์คู่',
  'Quick katar stabs in front: two hits, one from each fist.': 'แทงกาตาร์รวดเร็วไปด้านหน้า: โจมตีสองครั้ง หมัดละหนึ่งครั้ง',
  'Shadow Twin': 'เงาแฝด',
  'A glowing phantom copy of him splits off for 10 s: it runs to the nearest foe and stabs it on its own every 0.6 s (12 dmg). It cannot be hit.': 'ร่างแยกเงาเรืองแสงแยกตัวออกมา 10 วิ: วิ่งไปหาศัตรูที่ใกล้ที่สุดและแทงเองทุก 0.6 วิ (12 ดาเมจ) ร่างแยกไม่สามารถถูกโจมตีได้',
  'Vanishing Fang': 'เขี้ยวไร้เงา',
  'For 12 s he vanishes - foes lose him and targeted attacks pass through (area attacks still hit + reveal him) - and gets +50 Critical.': 'หายตัวไป 12 วิ - ศัตรูหาตัวไม่เจอและการโจมตีแบบเล็งเป้าจะทะลุผ่าน (สกิลหมู่ยังทำให้ปรากฏตัวได้) - และได้รับคริติคอล +50',
  'Twin Katars': 'กาตาร์คู่',
  'A katar on each fist: every basic attack hits twice.': 'สวมกาตาร์หมัดละเล่ม: การโจมตีปกติทุกครั้งโดนสองครั้ง',

  // ---------------------------------------------------------------- menghuo (เบ้งเฮ็ก)
  'Great Axe Cleave': 'จามขวานยักษ์',
  'A heavy great-axe cleave in front (140°, 150 px): 24 dmg.': 'จามขวานยักษ์หนักหน่วงไปด้านหน้า (140°, 150 px): 24 ดาเมจ',
  'Spirit Elephant Stampede': 'วิญญาณช้างศึกตะลุย',
  'A glowing spirit war elephant charges 750 px forward (width 170): every foe in its path takes 32 dmg and is STUNNED for 2 s - always, even bosses.': 'วิญญาณช้างศึกเรืองแสงพุ่งไปข้างหน้า 750 px (กว้าง 170): ศัตรูทุกตัวที่ขวางทางรับ 32 ดาเมจและติดสตัน 2 วิ - ติดแน่นอน แม้แต่บอส',
  "King's Whirlwind": 'พายุหมุนราชันย์',
  'Leaps onto the foe nearest the aim (up to 550 px) and smashes the ground (60 dmg within 200 px), then spins with his axe for 5 s: every 0.3 s each foe within 200 px takes 10 dmg. Nothing can hurt him while he spins.': 'กระโดดใส่ศัตรูที่ใกล้จุดเล็งที่สุด (ไกลสุด 550 px) แล้วทุบพื้น (60 ดาเมจในระยะ 200 px) จากนั้นหมุนขวานนาน 5 วิ: ทุก 0.3 วิ ศัตรูแต่ละตัวในระยะ 200 px รับ 10 ดาเมจ ระหว่างหมุนไม่มีสิ่งใดทำร้ายเขาได้',
  'Jungle King': 'ราชาแห่งพงไพร',

  // ---------------------------------------------------------------- zhoucang (จิวฉอง)
  'Twin-Blade Cleave': 'จามขวานสองคม',
  'A heavy double-bladed axe cleave in front (140°, 150 px): 24 dmg.': 'จามขวานสองคมหนักหน่วงไปด้านหน้า (140°, 150 px): 24 ดาเมจ',
  'Loyal Guard': 'องครักษ์ภักดี',
  'For 10 s: +25% physical damage, and every 2 s he heals 1% of his max HP. A glowing guardian aura.': 'เป็นเวลา 10 วิ: ดาเมจกายภาพ +25% และฟื้น HP 1% ของ HP สูงสุดทุก 2 วิ พร้อมออร่าผู้พิทักษ์เรืองแสง',
  'Mountain Fall': 'ขุนเขาถล่ม',
  'Leaps onto the foe nearest the aim (up to 550 px) and smashes the ground: 110 heavy damage to every foe within 210 px and STUN 3 s (bosses 1 s).': 'กระโดดใส่ศัตรูที่ใกล้จุดเล็งที่สุด (ไกลสุด 550 px) แล้วทุบพื้น: ดาเมจหนัก 110 ใส่ศัตรูทุกตัวในระยะ 210 px และสตัน 3 วิ (บอส 1 วิ)',
  'Iron Loyalty': 'ภักดีดั่งเหล็กกล้า',
  'His sworn body shrugs off blows: -10% damage taken.': 'ร่างที่สาบานภักดีทนทานต่อการโจมตี: รับดาเมจ -10%',

  // ---------------------------------------------------------------- caopi (โจผี)
  'Dark Blade': 'ดาบเหล็กทมิฬ',
  'A quick dark-steel sword slash in front (140°, 150 px): 20 dmg.': 'ฟันดาบเหล็กทมิฬรวดเร็วไปด้านหน้า (140°, 150 px): 20 ดาเมจ',
  'Mark of the Emperor': 'ตราแห่งจักรพรรดิ',
  'Marks the foe nearest the aim (up to 700 px) for 2 minutes: its DEF and M.DEF drop by 25%. A marked foe that vanishes can still be seen and hit.': 'ประทับตราศัตรูที่ใกล้จุดเล็งที่สุด (ไกลสุด 700 px) นาน 2 นาที: DEF และ M.DEF ลดลง 25% ศัตรูที่ถูกประทับตราแม้หายตัวก็ยังมองเห็นและโจมตีได้',
  'Imperial Blades': 'กระบี่จักรพรรดิ',
  'Summons 2-6 glowing swords circling him; one by one they dart at the nearest foes (up to 650 px): 40 dmg + 1 BLEED level per sword.': 'เรียกกระบี่เรืองแสง 2-6 เล่มลอยวนรอบตัว แล้วพุ่งใส่ศัตรูที่ใกล้ที่สุดทีละเล่ม (ไกลสุด 650 px): เล่มละ 40 ดาเมจ + เลือดไหล 1 ระดับ',
  'Imperial Poise': 'สง่างามแห่งราชัน',

  // ---------------------------------------------------------------- xusheng (ชีเซ่ง)
  'Quick stabs in front: two hits, one from each katar.': 'แทงรวดเร็วไปด้านหน้า: โจมตีสองครั้ง กาตาร์ละหนึ่งครั้ง',
  'Crimson Wall': 'กำแพงชาด',
  'For 12 s: +15% attack speed, Critical +10, and every basic hit has a 30% chance to hit DOUBLE (damage x2). A crimson-gold aura with two glowing katars circling him.': 'เป็นเวลา 12 วิ: ความเร็วโจมตี +15% คริติคอล +10 และการโจมตีปกติทุกครั้งมีโอกาส 30% โจมตีทวีคูณ (ดาเมจ x2) พร้อมออร่าแดงทองและกาตาร์เรืองแสงสองเล่มลอยวนรอบตัว',
  'Phantom River': 'สายน้ำมายา',
  'Vanishes for 10 s (targeted attacks miss him; area attacks hit + reveal him) with Critical +10; DOUBLE stays on and every DOUBLE hit deals x2 more (x4 in all).': 'หายตัวไป 10 วิ (การโจมตีแบบเล็งเป้าจะพลาด สกิลหมู่ทำให้ปรากฏตัว) พร้อมคริติคอล +10 ทวีคูณยังทำงานอยู่ และทุกครั้งที่ทวีคูณจะแรงขึ้นอีก x2 (รวม x4)',
  'A katar in each hand: every basic attack hits twice.': 'ถือกาตาร์มือละเล่ม: การโจมตีปกติทุกครั้งโดนสองครั้ง',

  // ---------------------------------------------------------------- luzhi (โลติด)
  'Dolphin Wave': 'คลื่นโลมา',
  'A glaive slash sends a glowing water dolphin leaping 520 px forward: every foe in its path takes 45 dmg and gets WET.': 'ฟันง้าวส่งโลมาน้ำเรืองแสงกระโจนไปข้างหน้า 520 px: ศัตรูทุกตัวที่ขวางทางรับ 45 ดาเมจและติดเปียก',
  'Kraken Slam': 'หมึกยักษ์ทุบพสุธา',
  'Leaps and slams the ground: giant octopus tentacles burst up within 230 px - every foe takes 60 dmg, is flung into the air, lands STUNNED for 3 s and gets WET +3 levels.': 'กระโดดทุบพื้น: หนวดหมึกยักษ์พุ่งขึ้นมาในระยะ 230 px - ศัตรูทุกตัวรับ 60 ดาเมจ ถูกเหวี่ยงขึ้นฟ้า ตกลงมาติดสตัน 3 วิ และติดเปียกเพิ่ม 3 ระดับ',
  "Scholar's Calm": 'ใจสงบแห่งบัณฑิต',
  'Steady mind, steady body: -10% damage taken.': 'ใจมั่นคง กายมั่นคง: รับดาเมจ -10%',

  // ---------------------------------------------------------------- mawan (ม้าอ้วน)
  'Flame Fangs': 'เขี้ยวเพลิง',
  "For 12 s: the thief's DOUBLE (every basic hit has a 30% chance to hit x2), and every hit has a 50% chance to set the foe on FIRE (BURN).": 'เป็นเวลา 12 วิ: ได้ทวีคูณแบบโจร (การโจมตีปกติทุกครั้งมีโอกาส 30% โจมตี x2) และทุกการโจมตีมีโอกาส 50% จุดไฟเผาศัตรู (เผาไหม้)',
  'Smoke Veil': 'ม่านควันพราง',
  'Vanishes for 10 s (targeted attacks miss him; area attacks hit + reveal him) with Critical +20 and +20% move speed.': 'หายตัวไป 10 วิ (การโจมตีแบบเล็งเป้าจะพลาด สกิลหมู่ทำให้ปรากฏตัว) พร้อมคริติคอล +20 และความเร็วเคลื่อนที่ +20%',

  // ---------------------------------------------------------------- xiahouba (แฮหัวป๋า)
  'Swift Lance': 'ทวนพริ้วไว',
  'For 12 s: +20% physical damage and +20% move speed.': 'เป็นเวลา 12 วิ: ดาเมจกายภาพ +20% และความเร็วเคลื่อนที่ +20%',
  'Spirit Steed': 'อาชาวิญญาณ',
  'Summons a see-through glowing brown spirit horse and rides it for 12 s: Critical +20, slows have no effect.': 'เรียกวิญญาณม้าสีน้ำตาลเรืองแสงโปร่งใสออกมาขี่นาน 12 วิ: คริติคอล +20 และไม่ติดช้าลง',
  "Rider's Grit": 'ทรหดแห่งอาชา',
  'Years in the saddle: -10% damage taken.': 'อยู่บนหลังม้ามานานปี: รับดาเมจ -10%',

  // ---------------------------------------------------------------- zhangji (เตียวเจ)
  'Desert Cleave': 'จามพายุทราย',
  'Sandstorm Triple': 'สามดาบพายุทราย',
  'Steps in on the target (up to 400 px) and cuts it 3 times (30 / 30 / 45 dmg); each cut has a 40% chance to cause BLEED.': 'ก้าวเข้าหาเป้าหมาย (ไกลสุด 400 px) แล้วฟัน 3 ครั้ง (30 / 30 / 45 ดาเมจ) แต่ละครั้งมีโอกาส 40% ทำให้เลือดไหล',
  'Desert Whirlwind': 'พายุหมุนทะเลทราย',
  'Spins his great sword in a sandstorm for 5 s: every 0.4 s each foe within 200 px takes 14 dmg.': 'หมุนดาบใหญ่กลางพายุทรายนาน 5 วิ: ทุก 0.4 วิ ศัตรูแต่ละตัวในระยะ 200 px รับ 14 ดาเมจ',
  'Desert Hide': 'หนังทะเลทราย',
  'Sun-baked and tough: -10% damage taken.': 'ผ่านแดดเผาจนแกร่ง: รับดาเมจ -10%',

  // ---------------------------------------------------------------- huangfusong (ฮองฮูสง)
  'Thorn Shield': 'โล่หนาม',
  'For 5 s a glowing shield of thorns surrounds him: every hit he takes is REFLECTED 50% back at the attacker, and the attacker is STUNNED for 2 s.': 'เป็นเวลา 5 วิ โล่หนามเรืองแสงล้อมรอบตัว: ทุกการโจมตีที่ได้รับจะสะท้อนกลับ 50% ใส่ผู้โจมตี และผู้โจมตีติดสตัน 2 วิ',
  'Phantom Spear': 'ทวนมายา',
  'He VANISHES for 12 s (targeted attacks miss him; area attacks hit + reveal him). His first hit is a sure CRITICAL, and for 12 s he has +20 Critical.': 'หายตัวไป 12 วิ (การโจมตีแบบเล็งเป้าจะพลาด สกิลหมู่ทำให้ปรากฏตัว) การโจมตีครั้งแรกติดคริติคอลแน่นอน และตลอด 12 วิ ได้รับคริติคอล +20',
  'Han Veteran': 'ขุนพลผ่านศึกแห่งฮั่น',

  // ---------------------------------------------------------------- taoqian (โตเกี๋ยม)
  'Root Snare': 'รากไม้พันธนาการ',
  'Glowing tree roots burst up round the foe nearest the aim (up to 520 px) and HOLD it for 5 s (bosses 2 s): it cannot move or attack and takes 8 dmg every second.': 'รากไม้เรืองแสงพุ่งขึ้นรอบศัตรูที่ใกล้จุดเล็งที่สุด (ไกลสุด 520 px) และตรึงไว้ 5 วิ (บอส 2 วิ): ขยับหรือโจมตีไม่ได้ และรับ 8 ดาเมจทุกวินาที',
  'Seed Bomb': 'ระเบิดเมล็ดพันธุ์',
  'Lobs a glowing seed bomb at the aim (up to 560 px): it bursts for 50 dmg within 190 px, then roots tear out of the ground for 3 s, lashing every foe inside for 16 dmg every 0.5 s.': 'โยนระเบิดเมล็ดพันธุ์เรืองแสงไปที่จุดเล็ง (ไกลสุด 560 px): ระเบิด 50 ดาเมจในระยะ 190 px จากนั้นรากไม้ทะลักขึ้นจากพื้นนาน 3 วิ ฟาดศัตรูทุกตัวข้างใน 16 ดาเมจทุก 0.5 วิ',
  'Seed Splash': 'เมล็ดพันธุ์แตกกระจาย',

  // ---------------------------------------------------------------- liubiao (เล่าเปียว)
  'Spark Bolt': 'ศรประกายเวท',
  'A small bolt of magic (760 px): 13 magic dmg.': 'ยิงลูกศรเวทเล็ก ๆ (760 px): 13 ดาเมจเวท',
  'Thunder Orb': 'ลูกแก้วอัสนี',
  'A crackling lightning ball flies along the aim (up to 700 px) and BURSTS on the first foe it touches: every foe within 150 px takes 34 magic dmg (x 1 + INT/2 %) and is PARALYSED (2 stacks).': 'ลูกบอลสายฟ้าแปลบปลาบพุ่งไปตามทิศเล็ง (ไกลสุด 700 px) และระเบิดใส่ศัตรูตัวแรกที่สัมผัส: ศัตรูทุกตัวในระยะ 150 px รับ 34 ดาเมจเวท (x 1 + INT/2 %) และติดชา (2 ชั้น)',
  'Storm Cloud': 'เมฆพายุอัสนี',
  'A glowing thunder cloud appears at the aim (up to 600 px) for 5 s: it drifts toward the nearest foe and every 0.6 s strikes the foes under it (130 px) with lightning: 18 magic dmg (x 1 + INT/2 %) and +1 paralysis.': 'เมฆสายฟ้าเรืองแสงปรากฏที่จุดเล็ง (ไกลสุด 600 px) นาน 5 วิ: ลอยไปหาศัตรูที่ใกล้ที่สุด และทุก 0.6 วิ ผ่าสายฟ้าใส่ศัตรูที่อยู่ใต้เมฆ (130 px): 18 ดาเมจเวท (x 1 + INT/2 %) และชา +1',
  'Eight Talents': 'แปดปราชญ์แห่งเกงจิ๋ว',

  // ---------------------------------------------------------------- zhangmiao (เตียวเมา)
  'One heavy musket ball (720 px): 16 dmg. Under Eagle Sight it flies 60% farther.': 'ยิงกระสุนปืนคาบศิลาหนักหนึ่งนัด (720 px): 16 ดาเมจ ขณะใช้ตาเหยี่ยวจะยิงได้ไกลขึ้น 60%',
  'Eagle Sight': 'ตาเหยี่ยว',
  'For 10 s: his shots reach 60% farther and he has +20 Critical.': 'เป็นเวลา 10 วิ: ยิงได้ไกลขึ้น 60% และได้รับคริติคอล +20',
  'Headshot': 'เป้าหมายกลางศีรษะ',
  'Locks a reticle on the head of the foe nearest the aim (up to 1100 px) for 0.8 s, then fires: a sure CRITICAL for 110 dmg, and the foe is STUNNED for 2 s.': 'ล็อกเป้าที่ศีรษะของศัตรูที่ใกล้จุดเล็งที่สุด (ไกลสุด 1100 px) นาน 0.8 วิ แล้วยิง: ติดคริติคอลแน่นอน 110 ดาเมจ และศัตรูติดสตัน 2 วิ',

  // ---------------------------------------------------------------- zhangbao (เตียวโป้)
  'Great Sword Slash': 'ฟันดาบใหญ่',
  'Wide great-sword slashes in front (130°, 130 px): 19 dmg.': 'ฟันดาบใหญ่กวาดกว้างไปด้านหน้า (130°, 130 px): 19 ดาเมจ',
  'Earth General’s Fury': 'โทสะขุนพลปฐพี',
  'For 5 s he deals +25% physical damage and gains +100 LUCKY (dodge chance).': 'เป็นเวลา 5 วิ ดาเมจกายภาพ +25% และได้รับโชค +100 (โอกาสหลบ)',
  'Sword Storm': 'พายุดาบ',
  'Spins into a glowing storm of blades for 4 s. He can keep walking: every 0.25 s every foe within 170 px of him takes 14 dmg.': 'หมุนตัวกลายเป็นพายุดาบเรืองแสงนาน 4 วิ ระหว่างนั้นยังเดินได้: ทุก 0.25 วิ ศัตรูทุกตัวในระยะ 170 px รอบตัวรับ 14 ดาเมจ',

  // ---------------------------------------------------------------- jiangqin (เจียวขิม)
  'A sword slash in front (110°, 115 px): 17 dmg.': 'ฟันดาบไปด้านหน้า (110°, 115 px): 17 ดาเมจ',
  'Tiger’s Resolve': 'ใจพยัคฆ์',
  'For 8 s he deals +15% physical damage and has +15% physical DEF.': 'เป็นเวลา 8 วิ ดาเมจกายภาพ +15% และ DEF กายภาพ +15%',
  'Twin Fang Assault': 'เขี้ยวคู่จู่โจม',
  'He dashes to the foe nearest the aim point (up to 520 px) and his tiger cub leaps in beside him: 6 alternating blows - his sabre, the cub’s claws - 14 + 2 × DEF each to the target and foes right next to it, the last one a double strike (x2) that knocks them back.': 'พุ่งเข้าหาศัตรูที่ใกล้จุดเล็งที่สุด (ไกลสุด 520 px) โดยลูกเสือกระโจนเข้ามาข้าง ๆ: โจมตีสลับกัน 6 ครั้ง - ดาบโค้งของเขาและกรงเล็บลูกเสือ - ครั้งละ 14 + 2 × DEF ใส่เป้าหมายและศัตรูที่อยู่ติดกัน ครั้งสุดท้ายเป็นการโจมตีสองเท่า (x2) ที่ทำให้กระเด็นถอยหลัง',
  'Tiger, his little tiger cub, fights at his side: claws foes near him, takes 20% of his damage and pounces on the nearest foe for a 1 s stun every 7 s.': 'เจ้าเสือ ลูกเสือตัวน้อยต่อสู้อยู่เคียงข้าง: ข่วนศัตรูที่อยู่ใกล้ รับดาเมจแทนเขา 20% และกระโจนใส่ศัตรูที่ใกล้ที่สุดทำให้ติดสตัน 1 วิ ทุก 7 วิ',

  // ---------------------------------------------------------------- gongsunyuan (กองซุนเยี่ยน)
  'White Horse Charge': 'ม้าขาวตะลุยศึก',
  'For 8 s he deals +15% physical damage and moves 15% faster.': 'เป็นเวลา 8 วิ ดาเมจกายภาพ +15% และเคลื่อนที่เร็วขึ้น 15%',
  'Mirror Shield of Liaodong': 'โล่กระจกเลียวตั๋ง',
  'For 10 s every ally within 380 px (him included) moves 10% faster, REFLECTS 50% of the physical damage they take back to the attacker, and heals 1% of max HP every 2 s.': 'เป็นเวลา 10 วิ เพื่อนร่วมทีมทุกคนในระยะ 380 px (รวมตัวเขา) เคลื่อนที่เร็วขึ้น 10% สะท้อนดาเมจกายภาพที่ได้รับ 50% กลับใส่ผู้โจมตี และฟื้น HP 1% ของ HP สูงสุดทุก 2 วิ',
  'Panda Guard': 'แพนด้าองครักษ์',
  'Bamboo, a giant panda, fights at his side: swipes foes near him, takes 30% of his damage and swipes the nearest foe for a 1 s stun every 8 s.': 'เจ้าไผ่ แพนด้ายักษ์ต่อสู้อยู่เคียงข้าง: ตะปบศัตรูที่อยู่ใกล้ รับดาเมจแทนเขา 30% และตะปบศัตรูที่ใกล้ที่สุดทำให้ติดสตัน 1 วิ ทุก 8 วิ',

  // ---------------------------------------------------------------- spearman (SPEARMAN class kit)
  'Spear Thrust': 'แทงทวน',
  'Thrust the spear forward (150 px): 16 dmg to every foe on the line.': 'แทงทวนไปข้างหน้า (150 px): 16 ดาเมจใส่ศัตรูทุกตัวในแนว',
  'Comet Lance': 'ทวนดาวหาง',
  'Charge 260 px in a trail of light (22 dmg to every foe touched), then a glowing thrust ahead: 40 dmg.': 'พุ่งไปข้างหน้า 260 px ทิ้งรอยแสงไว้ (22 ดาเมจใส่ศัตรูทุกตัวที่สัมผัส) แล้วแทงเรืองแสงไปข้างหน้า: 40 ดาเมจ',
  'Blossom Whirl': 'บุปผาหมุนวน',
  'Spin the spear all around you 4 times: 20 dmg each within 170 px. Every sweep has a 35% chance to make a foe bleed (6 dmg every 0.5 s for 4 s).': 'หมุนทวนรอบตัว 4 รอบ: รอบละ 20 ดาเมจในระยะ 170 px ทุกรอบมีโอกาส 35% ทำให้ศัตรูเลือดไหล (6 ดาเมจทุก 0.5 วิ นาน 4 วิ)',
  'Piercing Thrust': 'แทงทะลวง',
  'The spear thrust hits every foe on its line, not only the first one.': 'การแทงทวนโดนศัตรูทุกตัวในแนว ไม่ใช่แค่ตัวแรก',
};
export default DICT;
