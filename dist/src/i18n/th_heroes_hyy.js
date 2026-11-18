// Thai for HUANG YUEYING หวงเย่อิง (heroes.js HEROES.huangyueying, C042, 2026-10-31): hero card, voice, camp chatter.
// Kit = abilities_hyy.js: trait Inventor's Rounds (random-element basic shots), Frost Round, Elemental Barrage.
// Keys = the exact English strings. ข้า / ท่าน (clever, confident inventor girl).
const DICT = {
  'Huang Yueying': 'หวงเย่อิง',
  'Genius Inventor': 'นักประดิษฐ์อัจฉริยะ',
  'Ranged / Elemental Control': 'ระยะไกล / ควบคุมด้วยธาตุ',
  "Inventor's Rounds": 'กระสุนนักประดิษฐ์',
  'Every normal shot is a random elemental bullet: fire, lightning, poison, stun, water or fear. The foe gets a short, weak burn / shock / poison / daze / wet / fear (a foe can be stunned or feared by her normal shots at most once every 4 s).':
    'ยิงปกติสุ่มธาตุทุกนัด: ไฟ สายฟ้า พิษ มึนงง น้ำ หรือความกลัว เป้าหมายติดสถานะ ไฟไหม้/ชา/พิษ/มึนงง/เปียก/หวาดกลัว แบบสั้นและอ่อน (ศัตรูตัวเดิมติดมึนงงหรือหวาดกลัวจากยิงปกติได้ไม่เกิน 1 ครั้งทุก 4 วิ)',
  'Elemental Shot': 'กระสุนธาตุ',
  'One pistol bullet of a random element (540 px): 14 dmg + a short weak status of that element (1.5 s; stun 0.6 s).':
    'ยิงกระสุนปืนพกธาตุสุ่ม 1 นัด (540 px): 14 ดาเมจ + ติดสถานะของธาตุนั้นแบบสั้นและอ่อน (1.5 วิ, มึนงง 0.6 วิ)',
  'Frost Round': 'กระสุนน้ำแข็ง',
  'Fires one glowing ice bullet at the target: 40 dmg and FREEZES it for 3 s.': 'ยิงกระสุนน้ำแข็งเรืองแสง 1 นัดใส่เป้าหมาย: 40 ดาเมจ และแช่แข็ง 3 วิ',
  'FROST ROUND!': 'กระสุนน้ำแข็ง!',
  'Elemental Barrage': 'กระสุนหกธาตุ',
  'Charges her pistol for 3 s (she cannot move or be interrupted), then fires 6 glowing elemental bullets at the target, 28 dmg each: BURN, SHOCK (paralysis + slow), POISON, STUN 2 s, WET and FEAR (3 s each).':
    'ชาร์จปืน 3 วิ (เดินไม่ได้ แต่ไม่ถูกขัดจังหวะ) แล้วยิงกระสุนธาตุเรืองแสง 6 นัดใส่เป้าหมาย นัดละ 28 ดาเมจ: ไฟไหม้, ชา (ช้าลง), พิษ, มึนงง 2 วิ, เปียก และหวาดกลัว (อย่างละ 3 วิ)',
  'ELEMENTAL BARRAGE!': 'กระสุนหกธาตุ!',
  'CHARGING...': 'กำลังชาร์จ...',
  'BURN': 'ไฟไหม้', 'SHOCK': 'ชา', 'POISON': 'พิษ', 'WET': 'เปียก', 'FEAR': 'หวาดกลัว',
  "Zhuge Liang's brilliant wife, the inventor behind the wooden oxen and gliding horses. She fights with a pistol of her own design - and she has improved it twice since breakfast.":
    'ภรรยาผู้ปราดเปรื่องของจูกัดเหลียง นักประดิษฐ์ผู้สร้างวัวไม้ม้ากล นางสู้ด้วยปืนพกที่ออกแบบเอง และปรับปรุงมันไปแล้วสองรอบตั้งแต่มื้อเช้า',
  // ---------------------------------------------------------------- costumes (data/skins.js SKINS.huangyueying)
  'Yin-Yang Inventor': 'นักประดิษฐ์หยินหยาง',
  'Crystal Tinker': 'ช่างกลคริสตัล',
  'Tall black-and-gold scholar hat, purple-and-white yin-yang robe with a grey fur mantle, engraved silver-brass revolver (design c042 #1).':
    'หมวกบัณฑิตทรงสูงสีดำทอง ชุดคลุมหยินหยางม่วงขาวกับผ้าคลุมขนสัตว์สีเทา ปืนลูกโม่เงินทองเหลืองสลักลาย',
  'Black hair in a side bun with a purple ribbon, small black-and-gold hat, purple qipao battle robe with a white over-jacket and tool belt, steel pistol with a violet crystal (design c042 #4).':
    'ผมดำมวยข้างผูกริบบิ้นม่วง หมวกเล็กสีดำทอง ชุดรบกี่เพ้าสีม่วงกับเสื้อคลุมขาวและเข็มขัดเครื่องมือ ปืนพกเหล็กฝังคริสตัลม่วง',
  // ---------------------------------------------------------------- voice + callouts
  'A scratch. I will design armour for that.': 'แค่รอยถลอก เดี๋ยวข้าออกแบบเกราะกันไว้',
  'Dark? I brought a lamp. I built the lamp.': 'มืดหรือ? ข้าพกตะเกียงมา ตะเกียงที่ข้าสร้างเอง',
  'Think. There is always a mechanism.': 'คิดสิ ทุกอย่างย่อมมีกลไกของมัน',
  'Kongming, lend me your luck.': 'ขงเบ้ง ขอโชคของท่านให้ข้าหน่อย',
  'The flag is ours - as calculated.': 'ธงเป็นของเราแล้ว ตามที่คำนวณไว้',
  'A small design flaw. Fixing it.': 'ข้อบกพร่องเล็กน้อย กำลังแก้ไข',
  'Up! I tightened your bolts.': 'ลุกขึ้น! ข้าขันน็อตให้ท่านแล้ว',
  'Kongming... the plans... in my sleeve...': 'ขงเบ้ง... แบบแปลน... อยู่ในแขนเสื้อข้า...',
  'Precisely engineered.': 'แม่นยำตามแบบ',
  'Huang Yueying. Inventor. Please do not touch the gears.': 'ข้าคือหวงเย่อิง นักประดิษฐ์ อย่าแตะเฟืองของข้านะ',
  'Frost Round!': 'กระสุนน้ำแข็ง!',
  'Six elements - one trigger!': 'หกธาตุ ในไกเดียว!',
  // ---------------------------------------------------------------- camp chatter
  'The wooden ox needs no grass. Very economical.': 'วัวไม้ไม่ต้องกินหญ้า ประหยัดมาก',
  'Kongming has the fan. I have the pistol. We share the plans.': 'ขงเบ้งมีพัด ข้ามีปืน แผนการเราแบ่งกันใช้',
  'Every gear in this pistol I cut by hand.': 'เฟืองทุกชิ้นในปืนกระบอกนี้ ข้าตัดด้วยมือเอง',
};
export default DICT;
