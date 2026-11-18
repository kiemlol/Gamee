// Thai for the V8 "mage" Explore heroes (src/data/heroes_v8/mage.js): Nova, Emma, Mary - hero card text, ability
// names / descriptions, ult callouts, voice lines, ability shouts and camp chatter. Hero names stay Latin.
// Nova = ฉัน / เธอ (cheerful travelling scholar looking for a glowing snowball), Emma = ฉัน (proud, dramatic, secretly
// kind), Mary = ฉัน / จ้ะ / ที่รัก (playful, theatrical, calls everyone darling) - matches src/data/explore_heroes.js. 'Night Witch' / 'Sea Witch' already exist (skin names) and are not repeated.
const DICT = {
  // ---------------------------------------------------------------- Nova: card text
  'Snow Scholar': 'นักปราชญ์แห่งหิมะ',   // same as th_v8_npcs.js
  'A cheerful travelling scholar in a pom-pom hat, fluffy earmuffs and a scarf longer than most roads. She carries a snowflake spellbook and is searching the whole world for a legendary glowing snowball.':
    'นักปราชญ์สาวพเนจรผู้ร่าเริง สวมหมวกไหมพรมพู่กลม ที่ปิดหูขนปุย และผ้าพันคอที่ยาวกว่าถนนส่วนใหญ่ เธอพกตำราเวทเกล็ดหิมะ และกำลังออกตามหาก้อนหิมะเรืองแสงในตำนานไปทั่วโลก',
  'Glowing Snowball': 'ก้อนหิมะเรืองแสง',
  'Every 5th snowball is a Glowing Snowball: double damage, a bigger burst (r 120) and a 0.8 s freeze': 'ก้อนหิมะลูกที่ 5 ทุกครั้งจะเป็นก้อนหิมะเรืองแสง: ดาเมจ 2 เท่า ระเบิดกว้างขึ้น (r 120) และแช่แข็ง 0.8 วิ',
  'Big Snowball': 'ก้อนหิมะยักษ์',
  'Hurls a big snowball: 13 dmg, it bursts on impact (r 60, half damage) and chills the target for 1.2 s.': 'ขว้างก้อนหิมะลูกโต: ดาเมจ 13 แตกกระจายเมื่อโดน (r 60, ดาเมจครึ่งหนึ่ง) และทำให้เป้าหมายหนาวสั่น 1.2 วิ',
  'Snowball Avalanche': 'ก้อนหิมะถล่มทลาย',
  'Rolls a giant snowball 640 px forward that grows as it rolls: 30 dmg, knockback and a 1.5 s chill to every monster it runs over, then it bursts (r 160) for 35 dmg and a 1 s freeze.':
    'กลิ้งก้อนหิมะยักษ์ไปข้างหน้า 640 px ยิ่งกลิ้งยิ่งใหญ่: ดาเมจ 30 ผลักกระเด็น และหนาวสั่น 1.5 วิ ใส่มอนสเตอร์ทุกตัวที่ทับผ่าน แล้วระเบิด (r 160) ดาเมจ 35 และแช่แข็ง 1 วิ',
  'Glowing Blizzard': 'พายุหิมะเรืองแสง',
  'A huge storm of glowing snow swirls around Nova for 6 s (r 420) and follows her: 7 dmg every 0.3 s and a 45% slow to monsters inside, and every 0.75 s a glowing snowflake crashes onto a monster (20 dmg, r 60, 0.8 s freeze). The storm counts as light, so allies inside keep their courage.':
    'พายุหิมะเรืองแสงขนาดมหึมาหมุนวนรอบตัว Nova 6 วิ (r 420) และเคลื่อนตามเธอไป: ดาเมจ 7 ทุก 0.3 วิ และทำให้มอนสเตอร์ข้างในช้าลง 45% ทุก 0.75 วิ จะมีเกล็ดหิมะเรืองแสงพุ่งลงใส่มอนสเตอร์ (ดาเมจ 20, r 60, แช่แข็ง 0.8 วิ) พายุนับเป็นแสงสว่าง เพื่อนที่อยู่ข้างในจึงไม่เสียความกล้า',
  'GLOWING BLIZZARD!': 'พายุหิมะเรืองแสง!',
  // ---------------------------------------------------------------- Nova: voice
  'Healing, please! My notes say I am very hurt.': 'ขอฮีลหน่อย! ในสมุดจดบอกว่าฉันเจ็บหนักมาก',
  "It's so dark... a glowing snowball would really help right now.": 'มืดจัง... ถ้ามีก้อนหิมะเรืองแสงตอนนี้คงดีมากเลย',
  "I can't see! Not even my own snowflakes!": 'มองไม่เห็นเลย! ขนาดเกล็ดหิมะของตัวเองยังไม่เห็น!',
  'Glow, little flag, like the snowball in my stories!': 'ส่องแสงเข้านะธงน้อย เหมือนก้อนหิมะในนิทานของฉัน!',
  'Flag captured! Writing that down!': 'ยึดธงได้แล้ว! ขอจดไว้ก่อนนะ!',
  'They took our flag! That was not in my notes!': 'พวกมันแย่งธงเราไป! ในสมุดจดไม่ได้เขียนไว้นะ!',
  'Up you go! The road is long and I need company.': 'ลุกขึ้นเร็ว! ทางยังอีกยาวไกล ฉันอยากมีเพื่อนร่วมทาง',
  'So cold... so sleepy...': 'หนาวจัง... ง่วงจัง...',
  'Snowed in!': 'หิมะฝังเลย!',
  'Hello, traveller! Have you seen a glowing snowball?': 'สวัสดีนักเดินทาง! เคยเห็นก้อนหิมะเรืองแสงบ้างไหม?',
  'Here comes a big one!': 'ลูกใหญ่มาแล้ว!',
  'Snow, shine for me!': 'หิมะเอ๋ย เปล่งแสงให้ฉันที!',
  'It glows! ...Oh, it is just mine.': 'มันเรืองแสง! ...อ้าว ลูกของฉันเองนี่นา',
  'Page two hundred: the glowing snowball was last seen near a mountain. Or a muffin. My ink smudged.': 'หน้าสองร้อย: มีคนเห็นก้อนหิมะเรืองแสงครั้งสุดท้ายแถวภูเขา หรือไม่ก็มัฟฟิน หมึกมันเลอะน่ะ',
  'I have walked through nine winters looking for it. The tenth will be the one!': 'ฉันเดินผ่านฤดูหนาวมาเก้าครั้งเพื่อตามหามัน ครั้งที่สิบต้องเจอแน่!',
  'This fire is nice. But have you ever seen snow that glows?': 'กองไฟนี้ก็ดีนะ แต่เคยเห็นหิมะที่เรืองแสงได้ไหม?',
  // ---------------------------------------------------------------- Emma: card text
  'Ranged Magic / Crowd Control': 'เวทระยะไกล / ควบคุมฝูง',
  'A proud, sharp-tongued night witch in a cat-eared crescent-moon hat, with a twisted staff of violet witchfire and a crowd of little spirits. The villagers think purple magic means villain. She fights the Gloom anyway, every single night.':
    'แม่มดรัตติกาลผู้หยิ่งทะนงและปากร้าย สวมหมวกพระจันทร์เสี้ยวมีหูแมว ถือไม้เท้าบิดเกลียวลุกโชนด้วยไฟแม่มดสีม่วง และมีภูตตัวน้อยลอยตามเป็นขบวน ชาวบ้านคิดว่าเวทสีม่วงคือเวทของตัวร้าย แต่เธอก็ยังออกสู้กับความมืดมนทุกคืนอยู่ดี',
  "Witch's Hex": 'คำสาปแม่มด',
  'Every Hex Bolt curses a monster; the 4th curse detonates: 18 dark dmg around it (r 90) and a 0.4 s stun': 'ลูกไฟสาปทุกลูกจะสาปมอนสเตอร์ คำสาปที่ 4 จะระเบิด: ดาเมจมืด 18 รอบตัวมัน (r 90) และสตัน 0.4 วิ',
  'Hex Bolt': 'ลูกไฟสาป',
  'A glowing purple bolt of witchfire that weaves toward monsters (gentle homing): 10 dmg and 1 curse.': 'ลูกไฟแม่มดสีม่วงเรืองแสงที่พุ่งส่ายเข้าหามอนสเตอร์ (ติดตามเป้าเล็กน้อย): ดาเมจ 10 และสาป 1 ครั้ง',
  'Midnight Orb': 'ลูกแก้วเที่ยงคืน',
  'Hurls an orb of night to the aim point (max 560 px). It hovers for 1.6 s, dragging monsters within 200 px toward it and hitting 5 dmg every 0.25 s, then implodes for 34 dmg (r 200) and a 1.2 s stun.':
    'ขว้างลูกแก้วแห่งรัตติกาลไปยังจุดเล็ง (ไกลสุด 560 px) มันลอยค้างอยู่ 1.6 วิ ดูดมอนสเตอร์ในระยะ 200 px เข้าหา และสร้างดาเมจ 5 ทุก 0.25 วิ จากนั้นยุบตัวระเบิด ดาเมจ 34 (r 200) และสตัน 1.2 วิ',
  'Spirit Swarm': 'ฝูงภูตหลากสี',
  'Releases a swarm of 16 colourful spirits that hunt monsters within 900 px of Emma for 6 s: each spirit dives rapidly up to 8 times for 9 dmg (r 85); its last dive bursts in a rainbow flash.':
    'ปล่อยฝูงภูตหลากสี 16 ตน ออกไล่ล่ามอนสเตอร์ในระยะ 900 px รอบตัว Emma เป็นเวลา 6 วิ: ภูตแต่ละตนพุ่งชนรัวๆ ได้ถึง 8 ครั้ง ครั้งละ 9 ดาเมจ (r 85) และการพุ่งครั้งสุดท้ายจะระเบิดเป็นแสงสีรุ้ง',
  'SPIRIT SWARM!': 'ฝูงภูตหลากสี!',
  // ---------------------------------------------------------------- Emma: voice (proud, dramatic, secretly kind)
  'Heal me! Quickly! Before I get dramatic about it!': 'ฮีลฉันเดี๋ยวนี้! เร็วเข้า! ก่อนที่ฉันจะเริ่มดราม่า!',
  'Darkness? Please. The night and I are old friends.': 'ความมืดเหรอ? ขอทีเถอะ ราตรีกับฉันเป็นเพื่อนเก่ากัน',
  "I can't see! Who turned off my moon?!": 'มองไม่เห็น! ใครปิดพระจันทร์ของฉัน?!',
  'Rise, flag! The moon commands it! ...I command it.': 'ขึ้นไปเลยธง! พระจันทร์สั่ง! ...ฉันสั่งเองแหละ',
  'The flag is ours. You may applaud.': 'ธงเป็นของเราแล้ว ปรบมือให้ได้นะ',
  'They took our flag?! Someone is getting turned into a toad.': 'แย่งธงเราไปเหรอ?! เตรียมกลายเป็นคางคกได้เลย',
  'Up. Nobody falls on my watch. Not tonight.': 'ลุกขึ้น ไม่มีใครล้มขณะที่ฉันเฝ้าอยู่ ไม่ใช่คืนนี้',
  'This is... so... undignified...': 'นี่มัน... ช่าง... ไม่สง่าเลย...',
  'Hexed!': 'โดนสาปซะ!',
  'Yes, I am a witch. Yes, the purple is on purpose. Hello.': 'ใช่ ฉันเป็นแม่มด ใช่ สีม่วงนี่ตั้งใจ สวัสดี',
  'Fall into the night!': 'จงร่วงหล่นสู่รัตติกาล!',
  'Spirits! Show them how purple shines!': 'เหล่าภูต! แสดงให้พวกมันเห็นว่าสีม่วงเปล่งประกายแค่ไหน!',
  'Purple magic is not evil magic. It is fabulous magic. Big difference.': 'เวทสีม่วงไม่ใช่เวทชั่วร้าย มันคือเวทที่เริ่ดต่างหาก ต่างกันเยอะนะ',
  'My spirits are telling ghost stories again. They ARE the ghosts.': 'ภูตของฉันเล่าเรื่องผีกันอีกแล้ว ทั้งที่พวกมันก็เป็นผีเองนั่นแหละ',
  'Yes, the hat has cat ears. No, you may not touch them. ...Fine. Once.': 'ใช่ หมวกมีหูแมว ไม่ ห้ามจับ ...ก็ได้ ครั้งเดียวนะ',
  // ---------------------------------------------------------------- Mary: card text
  'Ranged Control / Burst': 'ควบคุมระยะไกล / ระเบิดดาเมจ',
  'A playful, theatrical sea witch with ocean-blue hair, seashell clips and a coral staff crowned with a water pearl. She talks to fish, calls everyone darling, and the tides always answer her.':
    'แม่มดทะเลขี้เล่นและชอบทำท่าทางเว่อร์ ๆ ผมสีฟ้าครามดั่งมหาสมุทร ติดกิ๊บเปลือกหอย ถือไม้เท้าปะการังที่ประดับด้วยไข่มุกน้ำ เธอคุยกับปลา เรียกทุกคนว่าที่รัก และกระแสน้ำก็ตอบเธอเสมอ',
  'Riptide': 'คลื่นดูด',
  'Her water SOAKS monsters for 3 s: 15% slow, and soaked monsters take +15% damage from Mary': 'น้ำของเธอทำให้มอนสเตอร์ "เปียกโชก" 3 วิ: ช้าลง 15% และมอนสเตอร์ที่เปียกโชกรับดาเมจจาก Mary เพิ่ม 15%',
  'Bubble Shot': 'ยิงฟองน้ำ',
  'A glowing water bubble: 12 dmg; it pops in a little splash and soaks the target.': 'ฟองน้ำเรืองแสง: ดาเมจ 12 แตกกระเซ็นเป็นละอองน้ำ และทำให้เป้าหมายเปียกโชก',
  'Tidal Wave': 'คลื่นยักษ์',
  'A big wave rushes 660 px forward (width 200): 34 dmg, it sweeps monsters along with it and soaks them.': 'คลื่นลูกใหญ่โถมไปข้างหน้า 660 px (กว้าง 200): ดาเมจ 34 พัดพามอนสเตอร์ไปด้วยและทำให้เปียกโชก',
  'Water Prison': 'คุกวารี',
  'Traps ONE monster (the one closest to the aim point) in a glowing water bubble for 10 s: it cannot move or attack (bosses are only stunned briefly and stay slowed 50%) and takes 8 dmg every 0.5 s. Then the bubble EXPLODES: 120 dmg + 20% of all damage the prisoner took inside, and 60 dmg to monsters within 220 px.':
    'ขังมอนสเตอร์ 1 ตัว (ตัวที่ใกล้จุดเล็งที่สุด) ไว้ในฟองน้ำเรืองแสง 10 วิ: มันขยับและโจมตีไม่ได้ (บอสจะติดสตันเพียงครู่เดียวและช้าลง 50%) และรับดาเมจ 8 ทุก 0.5 วิ จากนั้นฟองน้ำจะระเบิด: ดาเมจ 120 + 20% ของดาเมจทั้งหมดที่นักโทษได้รับขณะอยู่ข้างใน และดาเมจ 60 ใส่มอนสเตอร์ในระยะ 220 px',
  'WATER PRISON!': 'คุกวารี!',
  'TRAPPED': 'ติดกับ',
  // ---------------------------------------------------------------- Mary: voice (playful, theatrical, calls everyone darling)
  'Darling, I am drying out! Healing, please!': 'ที่รัก ฉันจะแห้งแล้ว! ขอฮีลหน่อยจ้ะ!',
  "It's so dark... like the deep sea, minus the glowing fish.": 'มืดจัง... เหมือนทะเลลึกเลย แค่ไม่มีปลาเรืองแสง',
  "I can't see, darling! Somebody light a lighthouse!": 'มองไม่เห็นเลยที่รัก! ใครก็ได้จุดประภาคารที!',
  'Rise with the tide, little flag!': 'ลอยขึ้นไปพร้อมกระแสน้ำนะธงน้อย!',
  'The flag is ours! The sea always wins, darling!': 'ธงเป็นของเราแล้ว! ทะเลชนะเสมอจ้ะที่รัก!',
  'Our flag! Washed away by rude little monsters!': 'ธงของเรา! โดนเจ้าพวกมอนสเตอร์มารยาททรามพัดหายไปแล้ว!',
  'Up you float, darling! Like a bubble!': 'ลอยขึ้นมาเลยที่รัก! เหมือนฟองน้ำ!',
  'Glub... glub...': 'บุ๋ง... บุ๋ง...',
  'Splash!': 'ซ่า!',
  'Hello, darling! Fancy a swim?': 'สวัสดีจ้ะที่รัก! ไปว่ายน้ำกันไหม?',
  'Surf is up, darling!': 'คลื่นมาแล้วจ้ะที่รัก!',
  'Into the bubble you go, darling!': 'เข้าไปอยู่ในฟองซะนะจ๊ะที่รัก!',
  'I miss the sea. This fire is the exact opposite of the sea.': 'คิดถึงทะเลจัง กองไฟนี่ตรงข้ามกับทะเลแบบสุด ๆ เลย',
  'My coral staff hums when the tide comes in. Even this far inland!': 'ไม้เท้าปะการังของฉันฮัมเพลงเวลาน้ำขึ้น แม้จะอยู่ไกลทะเลขนาดนี้ก็ตาม!',
  'A fish once told me a joke about water. I did not get it. Fish humour is deep.': 'ปลาเคยเล่ามุกเรื่องน้ำให้ฟัง ฉันไม่เก็ทเลย มุกปลามันลึกล้ำน่ะ',

  // ---------------------------------------------------------------- V9 camp chatter (scenes/hub_npc.js LINES.<id>.idle; greetings are in th_voice.js NAMED)
  'Note: in Arcadus, snow falls differently in every book. Fascinating!': 'บันทึก: ใน Arcadus หิมะตกไม่เหมือนกันเลยในแต่ละเล่ม น่าทึ่งมาก!',
  'Yuki\'s frost is perfect. She will not let me measure it. Yet.': 'น้ำแข็งของ Yuki สมบูรณ์แบบ เธอไม่ยอมให้ฉันวัด ...ยังไม่ยอมน่ะ',
  'I took notes on the training dummy. It is mostly straw and regret.': 'ฉันจดบันทึกเรื่องหุ่นฝึกซ้อม ส่วนใหญ่ทำจากฟางกับความเสียใจ',
  'Margaret lent me a map. I have already added three snowball sightings!': 'Margaret ให้ฉันยืมแผนที่ ฉันเพิ่มจุดที่เห็นก้อนหิมะไปแล้วสามจุด!',
  'The Gloom is purple. I am purple. Please stop comparing us.': 'เงามืดสีม่วง ฉันก็สีม่วง ช่วยเลิกเปรียบเทียบเราสักทีเถอะ',
  'Lisa says purple is not her colour. Good. It is mine.': 'Lisa บอกว่าสีม่วงไม่ใช่สีของเธอ ดีแล้ว เพราะมันเป็นสีของฉัน',
  'I hexed the training dummy. Now it has cat ears. You are welcome.': 'ฉันสาปหุ่นฝึกซ้อม ตอนนี้มันมีหูแมวแล้ว ไม่ต้องขอบใจ',
  'My spirits like this camp. They told me. Do not tell anyone they told me.': 'ภูตของฉันชอบค่ายนี้ พวกมันบอกฉันเอง อย่าบอกใครนะว่ามันบอก',
  'Rook calls himself a sea captain. Darling, he sails puddles.': 'Rook เรียกตัวเองว่ากัปตันเรือ ที่รัก เขาแล่นเรือในแอ่งน้ำจ้ะ',
  'I tried to teach the training dummy to swim. It sank. Dramatically.': 'ฉันลองสอนหุ่นฝึกซ้อมว่ายน้ำ มันจมจ้ะ แบบดราม่ามากด้วย',
  'Somewhere in Arcadus is a book that is all ocean, darling.': 'ที่ไหนสักแห่งใน Arcadus มีหนังสือที่เป็นทะเลทั้งเล่มนะที่รัก',
  'Neko wants fish. I said I would ask them nicely.': 'Neko อยากได้ปลา ฉันเลยบอกว่าจะลองขอพวกมันดี ๆ จ้ะ',
};
export default DICT;
