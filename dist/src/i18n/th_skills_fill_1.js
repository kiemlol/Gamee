// Thai for hero skill names + descriptions that had none (2026-10-28, user: "เพิ่มคำแปลไทยชื่อสกิล คำอธิบาย และชื่อค่าพลังที่ยังขาดให้ครบ"), part 1.
// Keys = the exact English strings from data/heroes.js (skills.js heroSkills). Hero names stay in Latin script.
const DICT = {
  // ---------------------------------------------------------------- liubei (เล่าปี่)
  'Raises a glowing Shu banner (r 420) for 4 s: every ally inside (summons and spirits too) heals 3% max HP at once, then 1% max HP every 2 s for 10 s, and gets +35% attack speed for 10 s. The banner counts as light.': 'ปักธงจ๊กเรืองแสง (รัศมี 420) นาน 4 วิ: พันธมิตรทุกคนในวง (รวมถึงตัวอัญเชิญและวิญญาณ) ฟื้น HP ทันที 3% ของ HP สูงสุด จากนั้นฟื้นอีก 1% ของ HP สูงสุดทุก 2 วิ นาน 10 วิ และได้ความเร็วโจมตี +35% นาน 10 วิ ธงนี้นับเป็นแหล่งแสงสว่าง',

  // ---------------------------------------------------------------- caocao (โจโฉ)
  'Yitian Slash': 'ฟันกระบี่อีเทียน',
  'Tidal Surge': 'คลื่นน้ำถาโถม',
  'A wave of water rushes forward 420 px: 30 dmg to every foe it touches and they are WET for 6 s (-30% Armor).': 'คลื่นน้ำพุ่งไปข้างหน้า 420 px: ศัตรูทุกตัวที่โดนรับ 30 ดาเมจ และเปียกน้ำนาน 6 วิ (เกราะ -30%)',
  'Wei Bulwark': 'ปราการแห่งวุย',
  'For 10 s every ally within 450 px (him included): +30% magic defense, +10% physical defense and heals 1% of max HP every 2 s.': 'นาน 10 วิ พันธมิตรทุกคนในระยะ 450 px (รวมตัวเขาเอง): ป้องกันเวท +30% ป้องกันกายภาพ +10% และฟื้น HP 1% ของ HP สูงสุดทุก 2 วิ',

  // ---------------------------------------------------------------- xiahouyuan (แฮหัวเอี๋ยน)
  'A quick single arrow (880 px): 14 dmg.': 'ยิงธนูเร็วหนึ่งดอก (880 px): 14 ดาเมจ',
  'Venom Volley': 'ห่าธนูอสรพิษ',
  'Shoots 3 glowing green poison arrows in a row at the foe nearest the aim point (up to 900 px): every arrow deals damage and adds 1 POISON level; if all 3 hit the same foe it gets 1 more poison level.': 'ยิงธนูพิษสีเขียวเรืองแสง 3 ดอกติดกันใส่ศัตรูที่ใกล้จุดเล็งที่สุด (ไกลสุด 900 px): ทุกดอกสร้างดาเมจและเพิ่มพิษ 1 ระดับ ถ้าโดนศัตรูตัวเดียวกันครบ 3 ดอก จะติดพิษเพิ่มอีก 1 ระดับ',
  'Venom Rain': 'ฝนธนูพิษ',
  'A glowing green circle (r 240) opens at the aim point (up to 760 px away) and 36 poison arrows rain into it over 1.8 s: each arrow hits the foes within 70 px of where it lands and adds 1 POISON level.': 'วงสีเขียวเรืองแสง (รัศมี 240) เปิดขึ้นที่จุดเล็ง (ไกลสุด 760 px) แล้วธนูพิษ 36 ดอกโปรยลงมาภายใน 1.8 วิ: แต่ละดอกโดนศัตรูในระยะ 70 px รอบจุดตกและเพิ่มพิษ 1 ระดับ',
  'Swift Raider': 'ขุนพลจู่โจมสายฟ้า',
  '+10% crit chance against foes farther than 450 px.': 'โอกาสคริติคอล +10% ต่อศัตรูที่อยู่ไกลเกิน 450 px',

  // ---------------------------------------------------------------- jiling (กิเหลง)
  'Battle Surge': 'ศึกเดือดพลุ่งพล่าน',
  'For 10 s he deals 15% more attack damage and moves 15% faster.': 'นาน 10 วิ ดาเมจโจมตีเพิ่มขึ้น 15% และเคลื่อนที่เร็วขึ้น 15%',
  'War God Fury': 'โทสะเทพสงคราม',
  'For 12 s: +15% attack damage, +15% attack speed and Critical +20.': 'นาน 12 วิ: ดาเมจโจมตี +15% ความเร็วโจมตี +15% และคริติคอล +20',
  'Thick Skin': 'หนังหนาทนทาน',

  // ---------------------------------------------------------------- chendeng (ตันเต๋ง)
  'Water Bolt': 'ลูกศรวารี',
  'Tide Blessing': 'พรแห่งกระแสน้ำ',
  'Glowing water swirls round him and every ally within 650 px: +20% MAGIC damage and +20% attack speed for 8 s.': 'สายน้ำเรืองแสงวนรอบตัวเขาและพันธมิตรทุกคนในระยะ 650 px: ดาเมจเวท +20% และความเร็วโจมตี +20% นาน 8 วิ',
  'Fountain Whirl': 'น้ำพุหมุนวน',
  'A glowing water fountain whirls round and round at the aim point (r 230, up to 720 px away) for 5 s: every 0.5 s every foe inside takes magic damage and is soaked to WET level 3.': 'น้ำพุเรืองแสงหมุนวนที่จุดเล็ง (รัศมี 230 ไกลสุด 720 px) นาน 5 วิ: ทุก 0.5 วิ ศัตรูทุกตัวในวงรับดาเมจเวทและเปียกโชกถึงระดับ 3',
  'Easy Tide': 'กระแสน้ำสบาย ๆ',

  // ---------------------------------------------------------------- zhoutai (จิวท่าย)
  'Long Sword Slash': 'ฟันดาบยาว',
  'Long sword slashes in front (120°, 135 px): 19 dmg.': 'ฟันดาบยาวไปข้างหน้า (120°, 135 px): 19 ดาเมจ',
  'Keen Edge': 'คมดาบเฉียบคม',
  'He focuses and his long sword shines: +50 Critical for 12 s.': 'เขารวมสมาธิจนดาบยาวเปล่งประกาย: คริติคอล +50 นาน 12 วิ',
  'Shadow Guard': 'องครักษ์เงา',
  'He vanishes for 10 s: weapon hits, arrows and targeted spells - physical or magic - cannot touch him, and foes lose him. Only area attacks (physical or magic) still hit him and REVEAL him. For the whole 10 s: +15% physical damage, +15% move speed and +15% attack speed.': 'เขาหายตัวไป 10 วิ: อาวุธ ลูกธนู และเวทแบบเล็งเป้าหมาย ทั้งกายภาพและเวท ทำอะไรเขาไม่ได้ และศัตรูมองไม่เห็นเขา มีเพียงสกิลหมู่เท่านั้นที่ยังโดนและเผยตัวเขาออกมา ตลอด 10 วิ: ดาเมจกายภาพ +15% ความเร็วเคลื่อนที่ +15% และความเร็วโจมตี +15%',
  'Twelve Scars': 'สิบสองรอยแผล',

  // ---------------------------------------------------------------- caimao (ชัวมอ)
  'Thunder Mine': 'กับระเบิดอัสนี',
  'Sets an electric mine at the aim point (up to 500 px away) that foes cannot see. The first foe to step near sets it off: a lightning blast (r 140) hits every foe inside and PARALYSES them to level 3. Up to 2 mines at once, each lasts 20 s.': 'วางกับระเบิดไฟฟ้าที่ศัตรูมองไม่เห็นไว้ที่จุดเล็ง (ไกลสุด 500 px) ศัตรูตัวแรกที่เข้าใกล้จะจุดชนวน: สายฟ้าระเบิด (รัศมี 140) โดนศัตรูทุกตัวในวงและทำให้ชาถึงระดับ 3 วางได้พร้อมกันสูงสุด 2 ลูก แต่ละลูกอยู่ได้ 20 วิ',
  'Thunderstorm Bomb': 'ระเบิดพายุอัสนี',
  'Hurls a big lightning bomb at the aim point (r 180, up to 650 px away). After the blast, 2 more lightning bolts crash down on the same spot, hitting every foe inside again.': 'ขว้างระเบิดสายฟ้าลูกใหญ่ไปที่จุดเล็ง (รัศมี 180 ไกลสุด 650 px) หลังระเบิด สายฟ้าอีก 2 สายฟาดลงจุดเดิม โดนศัตรูทุกตัวในวงซ้ำอีกครั้ง',
  'Spark Splash': 'ประกายไฟกระเซ็น',

  // ---------------------------------------------------------------- zhouyu (จิวยี่)
  'A small bolt of fire from his fan (760 px): 13 magic dmg.': 'ลูกไฟเล็ก ๆ จากพัดของเขา (760 px): 13 ดาเมจเวท',
  'Fire Ship Charge': 'เรือไฟพุ่งชน',
  'A blazing war junk charges 720 px forward (width 170), ramming every foe on the way: magic damage, knockback and a 50% chance to set it on fire (BURN).': 'เรือรบลุกเป็นไฟพุ่งไปข้างหน้า 720 px (กว้าง 170) ชนศัตรูทุกตัวที่ขวางทาง: ดาเมจเวท กระเด็นถอยหลัง และมีโอกาส 50% ติดไฟ (เผาไหม้)',
  'Red Cliffs Inferno': 'เพลิงผาแดง',
  'Turns the sky to fire for 15 s: a wall of flames shakes along the ground. Every 2 s EVERY foe takes INT/2 damage that pierces everything (no armour, block or crit), with a 30% chance to catch fire (BURN). One storm at a time.': 'ทำให้ท้องฟ้ากลายเป็นทะเลเพลิงนาน 15 วิ: กำแพงไฟสั่นไหวไปตามพื้น ทุก 2 วิ ศัตรูทุกตัวรับดาเมจ INT/2 แบบทะลุทุกอย่าง (ไม่คิดเกราะ การบล็อก หรือคริติคอล) และมีโอกาส 30% ติดไฟ (เผาไหม้) มีพายุเพลิงได้ทีละหนึ่งลูก',
  'Beautiful Zhou': 'โจวผู้งามสง่า',

  // ---------------------------------------------------------------- yuanshu (อ้วนสุด)
  'One heavy musket ball (720 px): 16 dmg.': 'กระสุนปืนคาบศิลาหนักหนึ่งนัด (720 px): 16 ดาเมจ',
  'Imperial Bullet Rain': 'ห่ากระสุนจักรพรรดิ',
  'Fires into the sky: a rain of glowing bullets falls on the aim area (r 170, up to 650 px) in 4 waves: every wave hits every foe inside for 8 dmg and slows it 20% for 2 s.': 'ยิงขึ้นฟ้า: ห่ากระสุนเรืองแสงตกลงบริเวณที่เล็ง (รัศมี 170 ไกลสุด 650 px) 4 ระลอก: ทุกระลอกโดนศัตรูทุกตัวในวง 8 ดาเมจ และทำให้ช้าลง 20% นาน 2 วิ',
  'Heaven\'s Mandate Shot': 'กระสุนอาณัติสวรรค์',
  'Locks on the foe nearest the aim (up to 950 px), charges and fires ONE huge glowing dragon bullet: 120 dmg and a guaranteed 3 s STUN.': 'ล็อกเป้าศัตรูที่ใกล้จุดเล็งที่สุด (ไกลสุด 950 px) ชาร์จพลังแล้วยิงกระสุนมังกรเรืองแสงขนาดยักษ์หนึ่งนัด: 120 ดาเมจ และสตันแน่นอน 3 วิ',
  'Imperial Musket': 'ปืนยาวจักรพรรดิ',
  'Long gun: +10% crit chance.': 'ปืนยาว: โอกาสคริติคอล +10%',

  // ---------------------------------------------------------------- gongsunzan (กองซุนจ้าน)
  'Spear Sweep': 'กวาดทวน',
  'A wide spear sweep (170°, 190 px): 17 dmg and knockback.': 'กวาดทวนวงกว้าง (170°, 190 px): 17 ดาเมจ และกระเด็นถอยหลัง',
  'White Cyclone Charge': 'พายุขาวพุ่งทะลวง',
  'Spins like a drill and charges 380 px forward: every foe on the way takes 34 dmg, is knocked aside and has a 20% chance to be STUNNED for 1.5 s.': 'หมุนตัวเหมือนสว่านแล้วพุ่งไปข้างหน้า 380 px: ศัตรูทุกตัวที่ขวางทางรับ 34 ดาเมจ กระเด็นออกด้านข้าง และมีโอกาส 20% ติดสตันนาน 1.5 วิ',
  'White Horse General': 'ขุนพลม้าขาว',
  'Rides a glowing white horse for 10 s: horse and rider shine, +25% move speed, +15% physical damage and +15% physical defence, immune to slows.': 'ขี่ม้าขาวเรืองแสงนาน 10 วิ: ทั้งม้าและผู้ขี่เปล่งประกาย ความเร็วเคลื่อนที่ +25% ดาเมจกายภาพ +15% และป้องกันกายภาพ +15% ไม่ติดสถานะช้าลง',
  'White Horse Pride': 'ศักดิ์ศรีม้าขาว',

  // ---------------------------------------------------------------- wenchou (บุนทิว)
  'A wide spear sweep (170°, 190 px): 18 dmg and knockback.': 'กวาดทวนวงกว้าง (170°, 190 px): 18 ดาเมจ และกระเด็นถอยหลัง',
  'Blazing Javelin': 'หอกเพลิงพุ่ง',
  'Hurls a flaming spear at the foe nearest the aim (up to 600 px): 34 dmg, the foe catches fire (BURN) and is STUNNED for 3 s.': 'ขว้างหอกเพลิงใส่ศัตรูที่ใกล้จุดเล็งที่สุด (ไกลสุด 600 px): 34 ดาเมจ ศัตรูติดไฟ (เผาไหม้) และติดสตันนาน 3 วิ',
  'Return from the Underworld': 'คืนชีพจากยมโลก',
  'Marks himself for 20 s: if he falls while marked, he rises again once with 40% HP and a purple-black blast - every foe within 260 px gets FEAR level 5 and flees in terror for 2.5 s.': 'ประทับตราตัวเองนาน 20 วิ: ถ้าล้มลงระหว่างมีตรา จะลุกขึ้นใหม่หนึ่งครั้งพร้อม HP 40% และระเบิดพลังสีม่วงดำ ศัตรูทุกตัวในระยะ 260 px ติดหวาดกลัวระดับ 5 และวิ่งหนีอย่างขวัญหนีดีฝ่อนาน 2.5 วิ',

  // ---------------------------------------------------------------- masu (ม้าเจ๊ก)
  'Ink Bolt': 'ลูกศรหมึก',
  'A small bolt of ink magic from his brush (760 px): 13 magic dmg.': 'ลูกเวทหมึกเล็ก ๆ จากพู่กันของเขา (760 px): 13 ดาเมจเวท',
  'Yin-Yang Brush': 'พู่กันหยินหยาง',
  'Sweeps a glowing purple-black ink beam with a rolling yin-yang along the aim (650 px, width 100): every foe in it takes 26 magic dmg (x 1 + INT/2 %) and is SILENCED for 5 s.': 'ตวัดลำแสงหมึกสีม่วงดำเรืองแสงพร้อมหยินหยางกลิ้งไปตามแนวเล็ง (650 px กว้าง 100): ศัตรูทุกตัวในแนวรับ 26 ดาเมจเวท (x 1 + INT/2 %) และติดใบ้นาน 5 วิ',
  'Ink Curse': 'คำสาปหมึก',
  'Writes a glowing curse seal on the ground at the aim (up to 600 px, radius 230) for 10 s: every 2 s each foe on it loses 4% of its MAX HP (20% in all) and is SILENCED for 3 s.': 'เขียนผนึกคำสาปเรืองแสงลงบนพื้นที่จุดเล็ง (ไกลสุด 600 px รัศมี 230) นาน 10 วิ: ทุก 2 วิ ศัตรูแต่ละตัวบนผนึกเสีย HP 4% ของ HP สูงสุด (รวม 20%) และติดใบ้นาน 3 วิ',
  'Bold Theory': 'ทฤษฎีกล้าบ้าบิ่น',

  // ---------------------------------------------------------------- yanyan (เงียมหงัน)
  'A strong single arrow (900 px): 15 dmg.': 'ยิงธนูแรงหนึ่งดอก (900 px): 15 ดาเมจ',
  'Binding Chain': 'โซ่พันธนาการ',
  'Shoots a glowing chain arrow at the foe nearest the aim (up to 800 px); the chain also lashes the next foe within 260 px and drags the two together. One foe caught: 20 dmg + STUN 2 s. Two foes: 20 dmg + STUN 5 s on both.': 'ยิงธนูโซ่เรืองแสงใส่ศัตรูที่ใกล้จุดเล็งที่สุด (ไกลสุด 800 px) โซ่ยังฟาดศัตรูตัวถัดไปในระยะ 260 px แล้วลากทั้งสองมาชนกัน จับได้หนึ่งตัว: 20 ดาเมจ + สตัน 2 วิ จับได้สองตัว: 20 ดาเมจ + สตัน 5 วิ ทั้งคู่',
  'Heaven-Piercing Arrow': 'ธนูทะลวงฟ้า',
  'Charges and fires one huge glowing arrow of light at the foe nearest the aim (up to 950 px): 150 heavy damage, DOUBLED if the foe is stunned.': 'ชาร์จพลังแล้วยิงธนูแสงเรืองรองขนาดยักษ์หนึ่งดอกใส่ศัตรูที่ใกล้จุดเล็งที่สุด (ไกลสุด 950 px): 150 ดาเมจหนัก และเพิ่มเป็นสองเท่าถ้าศัตรูติดสตันอยู่',
  'Unbowed Veteran': 'ทหารเฒ่าไม่ยอมก้มหัว',

  // ---------------------------------------------------------------- pangde (บังเต๊ก)
  'Twin Glaive Cut': 'ฟันง้าวคู่',
  'Quick cuts in front: two hits, one from each glaive.': 'ฟันเร็วไปข้างหน้า: โดนสองครั้ง ง้าวละหนึ่งครั้ง',
  'Coffin Oath': 'คำสาบานโลงศพ',
  'For 10 s: +15% physical damage and Critical +20. A steel-blue aura and a glowing coffin seal.': 'นาน 10 วิ: ดาเมจกายภาพ +15% และคริติคอล +20 พร้อมออร่าสีฟ้าเหล็กและผนึกโลงศพเรืองแสง',
  'Shadow of Fan': 'เงาแห่งด่านฝาน',
  'Vanishes for 10 s (targeted attacks miss him; area attacks hit + reveal him) with Critical +10, and every basic hit has a 30% chance to hit DOUBLE (damage x2).': 'หายตัวไป 10 วิ (การโจมตีแบบเล็งเป้าจะพลาด สกิลหมู่เผยตัวเขาได้) พร้อมคริติคอล +10 และการโจมตีปกติทุกครั้งมีโอกาส 30% โจมตีเบิ้ล (ดาเมจ x2)',
  'Twin Glaives': 'ง้าวคู่',
  'A short glaive in each hand: every basic attack hits twice.': 'ถือง้าวสั้นมือละเล่ม: การโจมตีปกติทุกครั้งโดนสองครั้ง',

  // ---------------------------------------------------------------- chenwu (ตันบู)
  'Elite Guard\'s Fury': 'โทสะทหารองครักษ์',
  'For 12 s: +25% physical damage and +25% attack speed.': 'นาน 12 วิ: ดาเมจกายภาพ +25% และความเร็วโจมตี +25%',
  'Glaive Rain': 'ฝนง้าววิญญาณ',
  '3-10 glowing spirit glaives fall one after another round the aim: each stab hits foes within 110 px for 30 dmg with a 25% chance to STUN for 2 s.': 'ง้าววิญญาณเรืองแสง 3-10 เล่มตกลงมาทีละเล่มรอบจุดเล็ง: แต่ละเล่มแทงโดนศัตรูในระยะ 110 px 30 ดาเมจ และมีโอกาส 25% สตันนาน 2 วิ',
  'Guard Captain': 'หัวหน้าองครักษ์',
  'Drilled to hold the line: -10% damage taken.': 'ฝึกมาเพื่อยืนหยัดรักษาแนว: ดาเมจที่ได้รับ -10%',

  // ---------------------------------------------------------------- dingfeng (เตงฮอง)
  'Snow Raid': 'จู่โจมกลางหิมะ',
  'For 12 s: the thief\'s DOUBLE (every basic hit has a 30% chance to hit x2), and every hit has a 50% chance to PARALYSE the foe.': 'นาน 12 วิ: ได้ความสามารถโจมตีเบิ้ลของสายโจร (การโจมตีปกติทุกครั้งมีโอกาส 30% โจมตี x2) และทุกการโจมตีมีโอกาส 50% ทำให้ศัตรูชา',
  'Ambush': 'ซุ่มโจมตี',
  'Vanishes for 10 s (targeted attacks miss him; area attacks hit + reveal him) with Critical +20; every hit from BEHIND the foe deals double damage.': 'หายตัวไป 10 วิ (การโจมตีแบบเล็งเป้าจะพลาด สกิลหมู่เผยตัวเขาได้) พร้อมคริติคอล +20 ทุกการโจมตีจากด้านหลังศัตรูสร้างดาเมจสองเท่า',

  // ---------------------------------------------------------------- dengai (เตงงาย)
  'A wide spear sweep in front (170°, 190 px): 16 dmg.': 'กวาดทวนวงกว้างไปข้างหน้า (170°, 190 px): 16 ดาเมจ',
  'Mountain March': 'เดินทัพข้ามขุนเขา',
  'Every hero within 320 px gets Block +10 and Counter +10 and heals 1% max HP every 2 s, for 12 s.': 'ฮีโร่ทุกคนในระยะ 320 px ได้บล็อก +10 และสวนกลับ +10 และฟื้น HP 1% ของ HP สูงสุดทุก 2 วิ นาน 12 วิ',
  'Spear Volley': 'ห่าหอกวิญญาณ',
  'Hurls 5 glowing spirit spears side by side in a battle line (650 px): every foe a spear hits takes 45 dmg and is STUNNED for 2 s.': 'ขว้างหอกวิญญาณเรืองแสง 5 เล่มเรียงหน้ากระดานเป็นแนวรบ (650 px): ศัตรูทุกตัวที่โดนหอกรับ 45 ดาเมจ และติดสตันนาน 2 วิ',
  'Mountain Walker': 'ผู้พิชิตขุนเขา',
  'Hardened by the Yinping march: -10% damage taken.': 'แกร่งขึ้นจากการเดินทัพผ่านอิมเป๋ง: ดาเมจที่ได้รับ -10%',

  // ---------------------------------------------------------------- mateng (ม้าเท้ง)
  'Halberd Sweep': 'กวาดง้าว',
  'A wide halberd sweep in front (170°, 190 px): 16 dmg.': 'กวาดง้าววงกว้างไปข้างหน้า (170°, 190 px): 16 ดาเมจ',
  'Xiliang Stampede': 'ม้าศึกเสเหลียงตะลุย',
  'Charges 480 px forward wrapped in a glowing spirit horse: every foe in the way takes 50 dmg and is knocked aside.': 'พุ่งไปข้างหน้า 480 px โดยมีม้าวิญญาณเรืองแสงห่อหุ้ม: ศัตรูทุกตัวที่ขวางทางรับ 50 ดาเมจ และกระเด็นออกด้านข้าง',
  'Lord of Xiliang': 'เจ้าแห่งเสเหลียง',
  'Rides a see-through glowing brown spirit horse for 12 s: +20% move speed, +20% physical damage, slows have no effect, and the horse tramples foes it runs into (25 dmg).': 'ขี่ม้าวิญญาณสีน้ำตาลโปร่งแสงเรืองรองนาน 12 วิ: ความเร็วเคลื่อนที่ +20% ดาเมจกายภาพ +20% ไม่ติดสถานะช้าลง และม้าเหยียบศัตรูที่วิ่งชน (25 ดาเมจ)',
  'Frontier Lord': 'เจ้าแห่งชายแดน',
  'Toughened by the western steppe: -10% damage taken.': 'แกร่งขึ้นจากทุ่งหญ้าตะวันตก: ดาเมจที่ได้รับ -10%',

  // ---------------------------------------------------------------- chengyu (เทียหยก)
  'A small bolt of fire (760 px): 13 magic dmg.': 'ลูกไฟเล็ก ๆ (760 px): 13 ดาเมจเวท',
  'A blazing meteor drops on the aim (up to 620 px): every foe within 150 px takes 30 magic dmg (x 1 + INT/2 %), is STUNNED 2 s and BURNS (2 stacks); embers glow on the ground.': 'อุกกาบาตเพลิงตกลงที่จุดเล็ง (ไกลสุด 620 px): ศัตรูทุกตัวในระยะ 150 px รับ 30 ดาเมจเวท (x 1 + INT/2 %) ติดสตัน 2 วิ และเผาไหม้ (2 ชั้น) ถ่านไฟลุกเรืองบนพื้น',
  'Phoenix Charge': 'หงส์เพลิงพุ่งทะยาน',
  'A fire phoenix flies 820 px forward through the whole depth of the field (180 px wide): every foe it passes takes 45 magic dmg (x 1 + INT/2 %) and BURNS (4 stacks); a trail of embers burns behind it.': 'หงส์เพลิงบินไปข้างหน้า 820 px ผ่านสนามรบตลอดความลึก (กว้าง 180 px): ศัตรูทุกตัวที่ผ่านรับ 45 ดาเมจเวท (x 1 + INT/2 %) และเผาไหม้ (4 ชั้น) ทิ้งรอยถ่านไฟลุกไหม้ไว้ข้างหลัง',
  'Strategist': 'กุนซือเจ้าแผนการ',

  // ---------------------------------------------------------------- zoujing (เจ้าเจ้ง)
  'Great Cleave': 'ฟันผ่ามหาดาบ',
  'Iron Ram': 'ไหล่เหล็กพุ่งชน',
  'Charges shoulder-first at the foe nearest the aim (up to 420 px): it takes 36 dmg and is KNOCKED far back; foes he barrels through take 50% and are shoved aside.': 'เอาไหล่พุ่งชนศัตรูที่ใกล้จุดเล็งที่สุด (ไกลสุด 420 px): เป้าหมายรับ 36 ดาเมจ และกระเด็นถอยไปไกล ศัตรูที่เขาพุ่งฝ่าไปรับ 50% และถูกผลักออกด้านข้าง',
  'Han Judgement': 'คำพิพากษาแห่งฮั่น',
  'Raises his great sword and SLAMS it down in front of him: every foe within 190 px takes 70 dmg and is STUNNED for 2 s.': 'ยกดาบใหญ่ขึ้นแล้วฟาดลงข้างหน้าเต็มแรง: ศัตรูทุกตัวในระยะ 190 px รับ 70 ดาเมจ และติดสตันนาน 2 วิ',
  'Han Discipline': 'วินัยทหารฮั่น',
  'Steady and stern: -10% damage taken.': 'มั่นคงและเข้มงวด: ดาเมจที่ได้รับ -10%',

  // ---------------------------------------------------------------- wangyun (อ้องอุ้น)
  'A glowing star drops on the aim (up to 620 px): every foe within 140 px takes 32 magic dmg (x 1 + INT/2 %) with a 25% chance to be STUNNED for 2 s.': 'ดาวเรืองแสงตกลงที่จุดเล็ง (ไกลสุด 620 px): ศัตรูทุกตัวในระยะ 140 px รับ 32 ดาเมจเวท (x 1 + INT/2 %) และมีโอกาส 25% ติดสตันนาน 2 วิ',
  'A star sigil spreads round him and 3-10 heavy star beams crash down round him (within 240 px): each hits every foe within 80 px for 45 magic dmg (x 1 + INT/2 %).': 'ยันต์ดวงดาวแผ่รอบตัวเขา แล้วลำแสงดาวหนักหน่วง 3-10 สายฟาดลงรอบตัว (ในระยะ 240 px): แต่ละสายโดนศัตรูทุกตัวในระยะ 80 px 45 ดาเมจเวท (x 1 + INT/2 %)',
  'Chain Stratagem': 'กลยุทธ์ห่วงโซ่',

  // ---------------------------------------------------------------- sunqian (ซุนเขียน)
  'Echo Bolt': 'ลูกศรเสียงสะท้อน',
  'Echo Seal': 'ผนึกเสียงสะท้อน',
  'A glowing seal of sound sinks into the ground at the aim (up to 600 px) for 4 s: any foe inside it (or walking in later) takes 24 magic dmg (x 1 + INT/2 %) and is STUNNED for 2 s - once per foe.': 'ผนึกเสียงเรืองแสงจมลงพื้นที่จุดเล็ง (ไกลสุด 600 px) นาน 4 วิ: ศัตรูที่อยู่ในผนึก (หรือเดินเข้ามาทีหลัง) รับ 24 ดาเมจเวท (x 1 + INT/2 %) และติดสตันนาน 2 วิ ได้ตัวละหนึ่งครั้ง',
  'Thunder Voice': 'สุรเสียงอัสนี',
  'A huge glowing sound wave rolls 620 px forward across a wide front (380 px): every foe it reaches takes 46 magic dmg (x 1 + INT/2 %), is shoved back and ROOTED for 3 s.': 'คลื่นเสียงเรืองแสงขนาดยักษ์ม้วนไปข้างหน้า 620 px เป็นแนวกว้าง (380 px): ศัตรูทุกตัวที่โดนรับ 46 ดาเมจเวท (x 1 + INT/2 %) ถูกผลักถอยหลัง และติดตรึงนาน 3 วิ',
  'Silver Tongue': 'ลิ้นทองวาจาคม',

  // ---------------------------------------------------------------- guanhai (กวนไฮ)
  'Alternating sabre slashes in front (120°, 120 px): 17 dmg.': 'ฟันกระบี่สลับซ้ายขวาไปข้างหน้า (120°, 120 px): 17 ดาเมจ',
  'Turban War Cry': 'เสียงคำรามโพกผ้าเหลือง',
  'For 10 s he and every ally within 450 px deal +20% physical damage.': 'นาน 10 วิ ตัวเขาและพันธมิตรทุกคนในระยะ 450 px ได้ดาเมจกายภาพ +20%',
  'Rebel Executioner': 'เพชฌฆาตกบฏ',
  'Leap to the target and bring the sabre down in one huge cut: 90 + 6 × STR damage, stuns it for 1 s.': 'กระโจนเข้าหาเป้าหมายแล้วฟันกระบี่ลงมาในดาบเดียว: ดาเมจ 90 + 6 × STR และสตันเป้าหมายนาน 1 วิ',

  // ---------------------------------------------------------------- liaohua (เลียวฮัว)
  'Shu Arrow': 'ธนูแห่งจ๊ก',
  'One arrow (840 px): 14 dmg. While Venom Arrows is on: a poison arrow with +30% range and a heavy poison.': 'ยิงธนูหนึ่งดอก (840 px): 14 ดาเมจ ระหว่างเปิดสกิลธนูอาบพิษ: กลายเป็นธนูพิษ ระยะ +30% และติดพิษรุนแรง',
  'Venom Arrows': 'ธนูอาบพิษ',
  'For 12 s his arrows are poison arrows: +30% range and a heavy POISON on every hit (14 dmg/s for 5 s).': 'นาน 12 วิ ธนูของเขากลายเป็นธนูพิษ: ระยะ +30% และทุกดอกที่โดนติดพิษรุนแรง (14 ดาเมจ/วิ นาน 5 วิ)',
  'Serpent Fang': 'เขี้ยวอสรพิษ',
  'A huge poison arrow locks onto the foe nearest the aim point (up to 950 px) and curves after it: 90 dmg, it is KNOCKED BACK and STUNNED for 1.5 s, and takes a very heavy poison (24 dmg/s for 6 s).': 'ธนูพิษขนาดยักษ์ล็อกเป้าศัตรูที่ใกล้จุดเล็งที่สุด (ไกลสุด 950 px) แล้วเลี้ยวตามไป: 90 ดาเมจ เป้าหมายกระเด็นถอยหลังและติดสตันนาน 1.5 วิ และติดพิษรุนแรงมาก (24 ดาเมจ/วิ นาน 6 วิ)',

  // ---------------------------------------------------------------- heyi (โฮงี)
  'Piercing Shield': 'โล่ทะลวงแนว',
  'He hurls his glowing yellow shield straight ahead (620 px): it passes through every foe on the line for 28 + 4 × DEF each, and each has a 30% chance to be STUNNED for 1.2 s.': 'ขว้างโล่สีเหลืองเรืองแสงตรงไปข้างหน้า (620 px): ทะลุศัตรูทุกตัวในแนว ตัวละ 28 + 4 × DEF ดาเมจ และแต่ละตัวมีโอกาส 30% ติดสตันนาน 1.2 วิ',
  'Rebel Rally': 'รวมพลกบฏ',
  'For 10 s every ally moves 15% faster, has +15% physical DEF and heals 1% of max HP every 2 s.': 'นาน 10 วิ พันธมิตรทุกคนเคลื่อนที่เร็วขึ้น 15% ได้ DEF กายภาพ +15% และฟื้น HP 1% ของ HP สูงสุดทุก 2 วิ',
  'Wild Boar': 'หมูป่าคู่ใจ',
  'Tusker, a wild boar, fights at his side: gores foes near him, takes 25% of his damage and charges the nearest foe for a 1 s stun every 8 s.': 'เจ้างาใหญ่ หมูป่าคู่ใจ สู้เคียงข้างเขา: ขวิดศัตรูที่อยู่ใกล้ รับดาเมจแทนเขา 25% และพุ่งชนศัตรูที่ใกล้ที่สุดให้ติดสตัน 1 วิ ทุก 8 วิ',

  // ---------------------------------------------------------------- bomber (BOMBER)
  'Land Mine': 'กับระเบิด',
  'Drop a mine at your feet (up to 3). A foe that steps on it sets it off: 30 dmg within 120 px.': 'วางกับระเบิดไว้ที่เท้า (สูงสุด 3 ลูก) ศัตรูที่เหยียบจะจุดชนวน: 30 ดาเมจ ในระยะ 120 px',
  'Fire Rain': 'ฝนเพลิง',
  'Throw 5 bombs over an area: 24 dmg each within 100 px, and every bomb leaves glowing fire on the ground for 4 s (5 dmg every 0.5 s).': 'ขว้างระเบิด 5 ลูกลงพื้นที่: ลูกละ 24 ดาเมจ ในระยะ 100 px และทุกลูกทิ้งเปลวไฟเรืองแสงไว้บนพื้นนาน 4 วิ (5 ดาเมจ ทุก 0.5 วิ)',

  // ---------------------------------------------------------------- shieldman (GUARDIAN)
  'A sword slash in front (110 deg, 115 px): 16 dmg.': 'ฟันดาบไปข้างหน้า (110 องศา, 115 px): 16 ดาเมจ',
  'For 8 s: DEF and M.DEF +20%. Also heals you once: 20 + 3 x your DEF.': 'นาน 8 วิ: DEF และ M.DEF +20% และฟื้น HP ให้ตัวเองหนึ่งครั้ง: 20 + 3 x DEF ของคุณ',
  'Shield Comet': 'ดาวหางโล่',
  'Throw a glowing power shield straight ahead (600 px): every foe it passes takes 40 + 4 x your DEF and is knocked back.': 'ขว้างโล่พลังเรืองแสงตรงไปข้างหน้า (600 px): ศัตรูทุกตัวที่โล่ผ่านรับดาเมจ 40 + 4 x DEF ของคุณ และกระเด็นถอยหลัง',
  'Snow Dog': 'สุนัขหิมะ',
  'Snowy, a white dog, follows you: bites foes near you, takes 20% of your damage and barks to stun the nearest foe for 0.8 s every 7 s.': 'เจ้าหิมะ สุนัขสีขาว ติดตามคุณ: กัดศัตรูที่อยู่ใกล้คุณ รับดาเมจแทนคุณ 20% และเห่าให้ศัตรูที่ใกล้ที่สุดติดสตัน 0.8 วิ ทุก 7 วิ',
};
export default DICT;
