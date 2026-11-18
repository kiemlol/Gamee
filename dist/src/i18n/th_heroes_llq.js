// Thai for LU LINGQI ลิหลิงฉี (heroes.js HEROES.lulingqi, C049, 2026-10-31): hero card, voice, camp chatter.
// Kit = her own (game/abilities_lulingqi.js: Stunning Arrow + Flying General's Storm); basic Arrow Shot + trait Hunter's Patience Thai = th_v10_archer.js.
// Keys = the exact English strings. ข้า / ท่าน (proud warrior daughter of Lu Bu).
const DICT = {
  'Lu Lingqi': 'ลิหลิงฉี',
  'Daughter of the Flying General': 'ธิดาแม่ทัพเหินหาว',
  "Lu Bu's only daughter, proud and fearless, with two long red pheasant feathers on her little crown. She inherited her father's warrior blood and fights with an ornate bow whose limbs end in silver wing blades.":
    'ธิดาคนเดียวของลิโป้ ทระนงและไม่เกรงกลัวสิ่งใด สวมมงกุฎเล็กประดับขนไก่ฟ้าสีแดงยาวสองเส้น นางได้สายเลือดนักรบมาจากบิดา และต่อสู้ด้วยคันธนูวิจิตรที่ปลายคันเป็นใบมีดรูปปีกสีเงิน',
  // ---------------------------------------------------------------- voice + callouts
  'A scratch! My father took worse before breakfast.': 'แค่รอยถลอก! ท่านพ่อโดนหนักกว่านี้ตั้งแต่ก่อนมื้อเช้า',
  'Dark? Then I aim by sound.': 'มืดหรือ? งั้นข้าเล็งด้วยเสียง',
  "I am Lu Bu's daughter. I do not shake.": 'ข้าคือธิดาลิโป้ ข้าไม่สั่นกลัว',
  'Rise, banner - fly like my feathers!': 'จงโบกสะบัด ธงเอ๋ย ดั่งขนนกบนมงกุฎข้า!',
  'The flag is ours. Father would be proud.': 'ธงเป็นของเราแล้ว ท่านพ่อคงภูมิใจ',
  'They took our flag? Not for long.': 'พวกมันชิงธงเราไปหรือ? อีกไม่นานหรอก',
  'Up! The bow is still strung.': 'ลุกขึ้น! สายธนูยังตึงอยู่',
  'Father... I missed...': 'ท่านพ่อ... ข้าพลาด...',
  'One arrow. Enough.': 'ศรเดียว พอแล้ว',
  'Lu Lingqi, daughter of Lu Bu. Try to keep up.': 'ข้าคือลิหลิงฉี ธิดาลิโป้ ตามให้ทันล่ะ',
  'Hold still!': 'อยู่นิ่งๆ!',
  'Arrows of the Flying General - all around!': 'ศรแม่ทัพเหินหาว - รอบทิศ!',
  // ---------------------------------------------------------------- own kit (abilities_lulingqi.js)
  'One arrow (880 px): 14 dmg.': 'ลูกธนูหนึ่งดอก (880 px): ดาเมจ 14',
  'Stunning Arrow': 'ศรสะท้านวิญญาณ',
  'STUNNING ARROW!': 'ศรสะท้านวิญญาณ!',
  'One glowing silver-winged arrow flies past other foes to the foe nearest the aim (up to 900 px): 45 dmg and STUNNED for 3 s (bosses shrug it off faster).':
    'ยิงศรปีกเงินเรืองแสงหนึ่งดอก พุ่งผ่านศัตรูตัวอื่นไปหาศัตรูที่ใกล้จุดเล็งที่สุด (ไกลสุด 900 px): ดาเมจ 45 และติดมึนงง 3 วิ (บอสหายมึนเร็วกว่า)',
  "Flying General's Storm": 'พายุศรแม่ทัพเหินหาว',
  "FLYING GENERAL'S STORM!": 'พายุศรแม่ทัพเหินหาว!',
  'She shoots all around herself 3 times: 3 rings of 16 glowing feather arrows fly out (r 300), 28 dmg per ring to every foe they reach. Every foe hit is STUNNED for 2 s (once per cast; bosses less).':
    'ยิงศรรอบตัว 3 ครั้ง: วงศรขนนกเรืองแสง 3 วง วงละ 16 ดอก พุ่งออกรอบทิศ (รัศมี 300) ศัตรูที่โดนรับดาเมจ 28 ต่อวง และติดมึนงง 2 วิ (ครั้งเดียวต่อการใช้ บอสน้อยกว่า)',
  'Silver Wing': 'ปีกเงิน',
  'Crimson Pheasant': 'ไก่ฟ้าชาด',
  'Imperial Gold': 'ทองราชวงศ์',
  'Silver Wing Ring': 'วงศรปีกเงิน',
  'Crimson Feather Spiral': 'เกลียวขนนกชาด',
  'Golden Halberd Star': 'ดาราทวนทอง',
  // ---------------------------------------------------------------- camp chatter
  'My father had Red Hare. I have these two red feathers. Close enough.': 'ท่านพ่อมีม้าเซ็กเธาว์ ข้ามีขนนกแดงสองเส้นนี้ ก็พอๆ กัน',
  'They say I fight like a man. I say I fight like a Lu.': 'ใครๆ ว่าข้าสู้เหมือนบุรุษ ข้าว่าข้าสู้เหมือนคนสกุลลิต่างหาก',
  'The wing blades on my bow are sharp. Do not test them.': 'ใบมีดปีกบนคันธนูข้าคมนัก อย่าลองดี',
};
export default DICT;
