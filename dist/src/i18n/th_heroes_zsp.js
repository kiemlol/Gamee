// Thai for ZHANG SHIPING เตียวสิเพง (heroes.js HEROES.zhangshiping, C097, 2026-10-31): hero card, voice, camp chatter, costumes.
// Own kit (game/abilities_zhangshiping.js, 2026-10-31): Hammer Swing / Hammer Burst / Fortune's Favour + PET passive Jinbao the Shiba (was trait Merchant's Fortune) + looks.
// Keys = the exact English strings. ข้า / ท่าน (bold, generous horse merchant).
const DICT = {
  'Zhang Shiping': 'เตียวสิเพง',
  'Horse Merchant of Zhongshan': 'พ่อค้าม้าแห่งจงซาน',
  'The rich horse merchant of Zhongshan who gave young Liu Bei horses, gold and iron to raise his first army. Generous, bold and loyal, he settles every bad deal with one huge iron war hammer.':
    'พ่อค้าม้าผู้มั่งคั่งแห่งจงซาน ผู้มอบม้า เงินทอง และเหล็กให้เล่าปี่หนุ่มตั้งกองทัพครั้งแรก ใจกว้าง กล้าหาญ และซื่อสัตย์ เขาปิดดีลที่ไม่ยุติธรรมทุกดีลด้วยค้อนเหล็กยักษ์เพียงอันเดียว',
  'Melee / Stun + Team Luck': 'ระยะประชิด / สตัน + โชคทั้งทีม',
  // ---------------------------------------------------------------- own kit (game/abilities_zhangshiping.js)
  // PET passive (2026-10-31, replaced Merchant's Fortune): Jinbao กิมป้อ, his loyal shiba
  'Jinbao the Shiba': 'ชิบะกิมป้อ',
  'Jinbao, his loyal shiba, fights at his side: bites foes near him (10 + 0.5 x STR physical), takes 15% of the damage he takes and barks to stun the nearest foe for 0.8 s every 8 s. While Jinbao is awake, Zhang Shiping has ARMOR +20 (physical defence; magic unchanged). Knocked out, Jinbao is back in 12 s.':
    'กิมป้อ สุนัขชิบะคู่ใจ ต่อสู้อยู่ข้างกาย: กัดศัตรูที่อยู่ใกล้เขา (ดาเมจกายภาพ 10 + 0.5 x STR) รับดาเมจแทน 15% ของที่เขาโดน และเห่าใส่ศัตรูที่ใกล้ที่สุดให้สตัน 0.8 วิ ทุก 8 วิ ขณะที่กิมป้อยังไม่หมดแรง เตียวสิเพงได้ เกราะ +20 (พลังป้องกันกายภาพ เวทไม่เปลี่ยน) ถ้ากิมป้อหมดแรงจะกลับมาใน 12 วิ',
  'Hammer Swing': 'เหวี่ยงค้อน',
  'Heavy swings of the iron war hammer in front (130°, 130 px): 20 dmg.': 'เหวี่ยงค้อนศึกเหล็กอย่างหนักหน่วงไปด้านหน้า (130°, 130 px): ดาเมจ 20',
  'Hammer Burst': 'ค้อนระเบิดพสุธา',
  'Leap onto the foe nearest the aim (up to 420 px) and smash down: 30 dmg to foes within 150 px. Then spin the hammer for 3 s (you can walk slowly): every 0.5 s, 12 dmg to every foe within 130 px. Every foe hit is STUNNED for 2 s, once per cast (bosses less).':
    'กระโดดลงใส่ศัตรูที่ใกล้จุดเล็งที่สุด (ไกลสุด 420 px) แล้วทุบลงพื้น: ดาเมจ 30 แก่ศัตรูในระยะ 150 px จากนั้นหมุนค้อนรอบตัว 3 วิ (เดินช้าๆ ได้): ทุก 0.5 วิ ดาเมจ 12 แก่ศัตรูทุกตัวในระยะ 130 px ศัตรูทุกตัวที่โดนจะติดสตัน 2 วิ ครั้งเดียวต่อการใช้ (บอสติดสั้นลง)',
  "Fortune's Favour": 'พรแห่งโชคลาภ',
  'Glowing four-petal flowers bloom over every ally on the map: LUCKY +100 for 5 s (they dodge far more hits and take fewer critical hits).':
    'ดอกไม้สี่กลีบเรืองแสงเบ่งบานเหนือพันธมิตรทุกคนทั้งแผนที่: LUCKY +100 นาน 5 วิ (หลบการโจมตีได้มากขึ้นมาก และโดนคริติคอลน้อยลง)',
  'HAMMER BURST!': 'ค้อนระเบิดพสุธา!',
  "FORTUNE'S FAVOUR!": 'พรแห่งโชคลาภ!',
  'LUCKY +100': 'LUCKY +100',
  'Special delivery - one hammer!': 'ส่งของด่วน - ค้อนหนึ่งอัน!',
  'Fortune favours my friends!': 'ขอโชคลาภจงอยู่กับสหายของข้า!',
  // looks (stats.skill.style / stats.ult.style)
  'Iron Gold': 'เหล็กทองคำ',
  'Thunder Steel': 'เหล็กอัสนี',
  'Ember Forge': 'เตาหลอมเพลิง',
  'Golden Fortune Blossom': 'บุปผาโชคลาภทองคำ',
  'Jade Clover Wind': 'สายลมใบโคลเวอร์หยก',
  'Lucky Horse Lanterns': 'โคมดอกไม้อาชานำโชค',
  // ---------------------------------------------------------------- costumes (data/skins.js SKINS.zhangshiping)
  'Bronze Scale Merchant': 'พ่อค้าเกราะเกล็ดสำริด',
  'Rune Hammer Rider': 'ขุนค้อนศิลาอักขระ',
  'Golden Horse General': 'ขุนพลอาชาทองคำ',
  'Caravan Brawler': 'นักสู้กองคาราวาน',
  'Gold Coin Tycoon': 'เศรษฐีเหรียญทอง',
  'Dark bronze scale armour with a brown fur collar and a long brown cape, a low ponytail and a cloth headband, a heavy black iron war hammer with gold bands (design c097_zhangshiping #3).':
    'เกราะเกล็ดสำริดเข้มกับปกขนสัตว์สีน้ำตาลและผ้าคลุมยาวสีน้ำตาล ผมมัดหางม้าต่ำกับผ้าคาดศีรษะ ค้อนศึกเหล็กดำหนักคาดแถบทอง',
  'Black battle robe with gold horse emblems and leather straps, a torn brown cape, a steel headband, a stone-and-iron war hammer carved with runes (design c097_zhangshiping #4).':
    'ชุดศึกสีดำประดับตราม้าทองและสายหนัง ผ้าคลุมสีน้ำตาลขาดวิ่น ผ้าคาดศีรษะเหล็ก ค้อนศึกหินผสมเหล็กสลักอักขระ',
  'Gold-trimmed black lamellar armour with a feather plume, a brown cape, a steel headband with a gold horse badge, an ornate iron war hammer with a gold horse emblem (design c097_zhangshiping #7).':
    'เกราะเกล็ดสีดำขลิบทองกับพู่ขนนก ผ้าคลุมสีน้ำตาล ผ้าคาดศีรษะเหล็กประดับตราม้าทอง ค้อนศึกเหล็กลวดลายงามประดับตราม้าทองคำ',
  'Sleeveless brown tunic over chainmail, leather bracers and a rope belt, a steel headband, a huge rough iron war hammer wrapped with rope (design c097_zhangshiping #8).':
    'เสื้อแขนกุดสีน้ำตาลทับเกราะโซ่ ปลอกแขนหนังและเข็มขัดเชือก ผ้าคาดศีรษะเหล็ก ค้อนศึกเหล็กหยาบขนาดยักษ์พันเชือก',
  "Rich merchant's black-and-gold robe with gold coin trim over armour, a fur-lined brown cape, a short ponytail with a gold hair band, a gold-banded iron war hammer with a horse engraving (design c097_zhangshiping #9).":
    'ชุดคลุมพ่อค้าเศรษฐีสีดำทองขลิบลายเหรียญทองทับเกราะ ผ้าคลุมสีน้ำตาลบุขนสัตว์ ผมหางม้าสั้นกับที่รัดผมทอง ค้อนศึกเหล็กคาดแถบทองสลักลายม้า',
  // ---------------------------------------------------------------- voice + callouts
  'A dent in the armour. I will add it to the bill.': 'เกราะบุบไปหน่อย ข้าจะลงบัญชีไว้',
  'Dark roads? I have led horse caravans through worse.': 'ทางมืดหรือ? ข้าเคยนำกองคาราวานม้าผ่านทางที่แย่กว่านี้มาแล้ว',
  'Steady, everyone. Steady, like a good horse.': 'มั่นคงไว้ทุกคน มั่นคงเหมือนม้าชั้นดี',
  'Raise the banner - I paid for that silk!': 'ชูธงขึ้น! ผ้าไหมผืนนั้นข้าออกเงินซื้อเองนะ!',
  'The flag is ours. A fine bargain.': 'ธงเป็นของเราแล้ว ดีลนี้คุ้มค่านัก',
  'They took our flag? That deal is not closed.': 'พวกมันชิงธงเราไปหรือ? ดีลนี้ยังไม่จบหรอก',
  'Up you get. An investment does not quit.': 'ลุกขึ้นเถิด เงินที่ลงทุนไปแล้วต้องไม่สูญเปล่า',
  'Lord Liu Bei... the horses...': 'ท่านเล่าปี่... ม้าพวกนั้น...',
  'Deal closed.': 'ปิดดีล',
  'Zhang Shiping of Zhongshan. Horses, gold, iron - and a hammer.': 'ข้าคือเตียวสิเพงแห่งจงซาน ม้า ทอง เหล็ก - และค้อนหนึ่งอัน',
  // ---------------------------------------------------------------- camp chatter
  'I gave Liu Bei horses and iron when he had nothing. Best deal I ever made.': 'ข้าให้ม้าและเหล็กแก่เล่าปี่ตอนที่เขายังไม่มีอะไรเลย นั่นคือดีลที่ดีที่สุดในชีวิตข้า',
  'A merchant weighs every coin. A hammer weighs every argument.': 'พ่อค้าชั่งทุกเหรียญ ส่วนค้อนชั่งทุกข้อโต้แย้ง',
  'Good horses, fair prices, heavy hammer. That is the whole business.': 'ม้าดี ราคายุติธรรม ค้อนหนัก นั่นคือธุรกิจทั้งหมดของข้า',
};
export default DICT;
