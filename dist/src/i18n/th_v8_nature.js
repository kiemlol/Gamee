// Thai for V8 group "nature" (data/heroes_v8/nature.js): Alice (Court Mage) + Isabel (Forest Druid) voice lines, camp
// chatter, ability shouts, ult callouts and hero card text. Hero / companion names stay in Latin script ("Alice",
// "Isabel", "Bramble"). Alice = ดิฉัน / ท่าน (polite court lady); Isabel = หนู / เธอ (cheerful forest girl).
// ('Forest Druid' is already in th_data.js as a costume name.)
const DICT = {
  // ---------------------------------------------------------------- Alice: hero card
  'Court Mage': 'จอมเวทราชสำนัก',
  'The royal court\'s gentle mage: long dark hair, a gold circlet and a jewelled tome. A swarm of fireflies follows her everywhere. They mend wounds, and when the crown commands it, they fall like burning stars.':
    'จอมเวทผู้อ่อนโยนแห่งราชสำนัก ผมดำยาว สวมรัดเกล้าทองคำ และถือคัมภีร์ประดับอัญมณี ฝูงหิ่งห้อยติดตามเธอไปทุกหนแห่ง พวกมันรักษาบาดแผล และเมื่อมงกุฎมีบัญชา พวกมันจะร่วงลงมาราวกับดวงดาวลุกโชน',
  'Firefly Grace': 'พรแห่งหิ่งห้อย',
  'A healing firefly circles Alice. Every 3 s it flies to the most wounded ally within 450 px (Alice included) and heals 5% of their max HP.':
    'หิ่งห้อยแห่งการเยียวยาบินวนรอบตัว Alice ทุก 3 วินาทีมันจะบินไปหาเพื่อนที่บาดเจ็บหนักที่สุดในระยะ 450 px (รวมถึง Alice) และฟื้นฟู 5% ของ HP สูงสุด',
  'Firefly Spark': 'ประกายหิ่งห้อย',
  'A glowing firefly darts out and homes in on a monster: 10 dmg.': 'หิ่งห้อยเรืองแสงพุ่งออกไปไล่ตามมอนสเตอร์: ความเสียหาย 10',
  'Lantern Blessing': 'พรแห่งตะเกียง',
  'Golden light links up to 3 allies within 480 px (most wounded first, Alice included): each heals 24 HP, gains 20 courage and a light ward that blocks 20 damage for 5 s.':
    'แสงทองเชื่อมถึงเพื่อนได้สูงสุด 3 คนในระยะ 480 px (คนที่บาดเจ็บหนักสุดก่อน รวมถึง Alice): แต่ละคนฟื้นฟู 24 HP ได้รับความกล้า 20 และม่านแสงที่กันความเสียหายได้ 20 นาน 5 วินาที',
  'Firefly Tempest': 'พายุหิ่งห้อย',
  'A great swarm of glowing fireflies gathers above the aim point and dives onto the ground 6 times over 3 s (r 260): 18 dmg per dive. Allies inside heal 3% max HP per dive. The swarm counts as light.':
    'ฝูงหิ่งห้อยเรืองแสงมหาศาลรวมตัวเหนือจุดเล็ง แล้วดิ่งลงสู่พื้น 6 ระลอกใน 3 วินาที (รัศมี 260): ความเสียหาย 18 ต่อระลอก เพื่อนในวงฟื้นฟู 3% ของ HP สูงสุดต่อระลอก ฝูงหิ่งห้อยนับเป็นแสงสว่าง',
  'FIREFLY TEMPEST!': 'พายุหิ่งห้อย!',
  // ---------------------------------------------------------------- Alice: voice (HEROES.celeste.voice)
  'A healer who needs healing... how embarrassing.': 'หมอที่ต้องให้คนอื่นรักษา... น่าอายจริงเชียว',
  'So dark... even the palace cellars were never this dim.': 'มืดจัง... ขนาดห้องใต้ดินในวังยังไม่มืดเท่านี้เลย',
  'I cannot see! Little fireflies, light the way!': 'ดิฉันมองไม่เห็น! หิ่งห้อยน้อย ช่วยส่องทางที!',
  'By royal decree, rise, little flag.': 'ตามพระราชโองการ จงตั้งตระหง่านเถิด ธงน้อย',
  'The flag is secured. The court thanks you.': 'ยึดธงได้แล้ว ราชสำนักขอขอบคุณท่าน',
  'Our flag! That was crown property!': 'ธงของเรา! นั่นเป็นสมบัติของมงกุฎนะ!',
  'Rise, friend. Your story is not over yet.': 'ลุกขึ้นเถิดสหาย เรื่องราวของท่านยังไม่จบ',
  'The lanterns... are going out...': 'ตะเกียง... กำลังดับลง...',
  'Dismissed.': 'ถอยไปได้',
  'Good day. Alice, mage of the royal court, at your service.': 'สวัสดีค่ะ ดิฉัน Alice จอมเวทแห่งราชสำนัก ยินดีรับใช้',
  'Light, mend them!': 'แสงเอ๋ย จงเยียวยาพวกเขา!',
  'Fireflies, descend!': 'หิ่งห้อยเอ๋ย จงโปรยลงมา!',
  'The queen once asked me for a star. I brought her a firefly. She laughed for a week.': 'ครั้งหนึ่งราชินีขอดวงดาวจากดิฉัน ดิฉันเลยนำหิ่งห้อยไปถวาย พระองค์ทรงพระสรวลไปทั้งสัปดาห์',
  'Every firefly has a name. That one is Sir Glimmer.': 'หิ่งห้อยทุกตัวมีชื่อนะ ตัวนั้นคือท่านเซอร์ Glimmer',
  'Rest now. I will keep the lanterns lit.': 'พักผ่อนเถิด ดิฉันจะคอยจุดตะเกียงไว้ให้',

  // ---------------------------------------------------------------- Isabel: hero card
  'Summoner / Control': 'ผู้อัญเชิญ / ควบคุม',
  'A cheerful druid with moss-green hair and a flower crown, raised by the deep forest. Her blooming staff burns with a gentle wildfire, and her best friend is Bramble, a very big, very loyal bear.':
    'ดรูอิดสาวร่าเริงผมสีเขียวมอส สวมมงกุฎดอกไม้ เติบโตมากับป่าลึก ไม้เท้าเบ่งบานของเธอลุกไหม้ด้วยไฟป่าอันอ่อนโยน และเพื่อนรักของเธอคือ Bramble หมีตัวใหญ่มาก ๆ ที่ซื่อสัตย์มาก ๆ',
  'Wild Bond': 'สายใยแห่งพงไพร',
  'Bramble, a big forest bear, wakes beside Isabel and fights in melee (scales with M.ATK). Every swipe that lands shortens her skill cooldown by 0.5 s.':
    'Bramble หมีป่าตัวใหญ่ตื่นขึ้นข้างกาย Isabel และต่อสู้ระยะประชิด (แรงขึ้นตาม M.ATK) ทุกครั้งที่อุ้งเท้าตะปบโดน คูลดาวน์สกิลของเธอจะลดลง 0.5 วินาที',
  'Wildfire Seed': 'เมล็ดไฟป่า',
  'Flicks a glowing seed of forest fire: 10 dmg and a light burn (3 dmg/s for 2 s).': 'ดีดเมล็ดไฟป่าเรืองแสง: ความเสียหาย 10 และติดไฟเล็กน้อย (3 ต่อวินาที นาน 2 วินาที)',
  'Bramble Leap': 'Bramble กระโจน',
  'Bramble leaps onto the aim point (reach 560) and crashes down (r 170): 40 dmg, knockback and a 0.8 s stun. Then he fights in a frenzy for 4 s (+60% attack speed).':
    'Bramble กระโจนไปยังจุดเล็ง (ระยะ 560) แล้วทิ้งตัวกระแทกพื้น (รัศมี 170): ความเสียหาย 40 ผลักกระเด็น และสตัน 0.8 วินาที จากนั้นมันจะต่อสู้อย่างบ้าคลั่ง 4 วินาที (ความเร็วโจมตี +60%)',
  'Wildroot Grasp': 'รากไม้พันธนาการ',
  'Glowing roots burst from the ground at the aim point (r 270): 50 dmg, and every monster inside is grabbed and STUNNED for 2.5 s. The roots keep squeezing for 3.5 s: 10 dmg every 0.5 s and 50% slow.':
    'รากไม้เรืองแสงพุ่งทะลุพื้นขึ้นมาที่จุดเล็ง (รัศมี 270): ความเสียหาย 50 และมอนสเตอร์ทุกตัวในวงถูกรัดจน "สตัน" 2.5 วินาที รากไม้ยังบีบรัดต่ออีก 3.5 วินาที: ความเสียหาย 10 ทุก 0.5 วินาที และช้าลง 50%',
  'WILDROOT GRASP!': 'รากไม้พันธนาการ!',
  'FRENZY': 'คลั่ง',
  // ---------------------------------------------------------------- Isabel: voice (HEROES.briar.voice)
  'Ouch! Bramble, I need a hug... and a healer!': 'โอ๊ย! Bramble หนูอยากได้กอด... แล้วก็หมอด้วย!',
  "It's so dark... the forest never feels this cold.": 'มืดจัง... ป่าไม่เคยหนาวเหน็บขนาดนี้เลย',
  "I can't see! Bramble, stay close, okay?": 'หนูมองไม่เห็น! Bramble อยู่ใกล้ ๆ นะ ตกลงไหม?',
  'Grow, little flag! Grow tall!': 'โตเร็ว ๆ นะธงน้อย! โตให้สูง ๆ!',
  'The flag is ours! Bramble, happy dance!': 'ธงเป็นของเราแล้ว! Bramble เต้นดีใจกัน!',
  'Hey! Leave our flag alone!': 'เฮ้! อย่ามายุ่งกับธงของเรานะ!',
  'Up you get! The forest is not done with you!': 'ลุกขึ้นมา! ป่ายังไม่อยากให้เธอไปไหนนะ!',
  'Bramble... guard me...': 'Bramble... ปกป้องหนูที...',
  'Back to the soil!': 'กลับคืนสู่ผืนดินซะ!',
  'Hi! This is Bramble. He likes you!': 'สวัสดี! นี่คือ Bramble เขาชอบเธอนะ!',
  'Get them, Bramble!': 'จัดการเลย Bramble!',
  'Roots of the deep wood, hold them!': 'รากไม้แห่งป่าลึก จงจับพวกมันไว้!',
  'Bramble ate all the honey again. I am not even surprised.': 'Bramble กินน้ำผึ้งหมดอีกแล้ว หนูไม่แปลกใจเลยสักนิด',
  'Shh... listen. The trees are telling stories tonight.': 'ชู่... ฟังสิ คืนนี้ต้นไม้กำลังเล่านิทานกันอยู่',
  'My staff only burns bad things. Mostly.': 'ไม้เท้าของหนูเผาแต่สิ่งไม่ดีเท่านั้น ส่วนใหญ่นะ',

  // ---------------------------------------------------------------- V9 camp chatter (scenes/hub_npc.js LINES.<id>.idle; greetings are in th_voice.js NAMED)
  'Whoever stacked those crates, please do it again. Neatly.': 'ใครเป็นคนวางลังพวกนั้น ช่วยวางใหม่ด้วยค่ะ ให้เรียบร้อย',
  'Sir Glimmer saved a moth from Vesper. Knighted again!': 'เซอร์ Glimmer ช่วยผีเสื้อกลางคืนจาก Vesper ได้เป็นอัศวินอีกแล้ว!',
  'Arcadus reminds me of the royal library back home.': 'Arcadus ทำให้ดิฉันนึกถึงหอสมุดหลวงที่บ้านเกิด',
  'The Market queue was a mess. I drew a line. Follow it.': 'แถวที่ตลาดไม่เป็นระเบียบเลย ดิฉันขีดเส้นไว้แล้ว เดินตามด้วยค่ะ',
  'Bramble tried to hug the training dummy. Now we need a new dummy.': 'Bramble พยายามกอดหุ่นฝึกซ้อม ตอนนี้เลยต้องหาหุ่นตัวใหม่แล้ว',
  'The trees here whisper stories from other books!': 'ต้นไม้ที่นี่กระซิบเล่าเรื่องจากหนังสือเล่มอื่นด้วยล่ะ!',
  'Sylas is very serious. Bramble sits on him so he can relax.': 'Sylas จริงจังมาก Bramble เลยนั่งทับเขาให้ผ่อนคลาย',
  'I talked to a rock today. It did not answer. Rocks are shy.': 'วันนี้หนูคุยกับก้อนหิน มันไม่ตอบเลย ก้อนหินขี้อายน่ะ',
};
export default DICT;
