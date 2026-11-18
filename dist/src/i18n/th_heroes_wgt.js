// Thai for LADY WU งอก๊กไถ้ (Wu Guotai; heroes.js HEROES.wuguotai, C092, 2026-10-31): hero card, voice, camp chatter, costumes.
// Kit = her own (game/abilities_wuguotai.js: Tiger Barrage + Tiger Mother's Storm, 3 skill looks + 3 ult designs); basic Twin Shot + trait
// Twin Pistols Thai come from the gunner job dictionaries. Keys = the exact English strings. ข้า / เจ้า (wise, strict mother of Wu).
const DICT = {
  'Lady Wu': 'งอก๊กไถ้',
  'Mother of Wu': 'มารดาแห่งง่อ',
  'Ranged / Twin Pistols DPS': 'ระยะไกล / ปืนพกคู่สายดาเมจ',
  'Wu Guotai, the wise and fearless mother of Sun Ce and Sun Quan. She raised the lions of Wu - and she still keeps a pistol in each hand for anyone who forgets it.':
    'งอก๊กไถ้ มารดาผู้ปราดเปรื่องและไม่หวั่นเกรงของซุนเซ็กและซุนกวน นางเลี้ยงดูพยัคฆ์แห่งง่อมากับมือ และยังถือปืนพกไว้มือละกระบอกสำหรับใครก็ตามที่ลืมข้อนี้',
  // ---------------------------------------------------------------- costumes (data/skins.js SKINS.wuguotai)
  'Tiger of Wu': 'พยัคฆ์แห่งง่อ',
  'Golden Tide': 'กระแสคลื่นทองคำ',
  'Teal-and-white battle robe with gold tiger emblems, a short fur-trimmed cape, a high dark-blue ponytail with a gold circlet; two gold-engraved flintlock pistols (design c092 #3).':
    'ชุดรบสีเขียวน้ำทะเลสลับขาวประดับตราเสือทอง ผ้าคลุมสั้นขลิบขนสัตว์ ผมหางม้าสูงสีน้ำเงินเข้มกับรัดเกล้าทอง ปืนพกคาบศิลาสลักลายทองสองกระบอก',
  'Dark teal robe with gold scale trim, a long black-and-teal fur cape, a dark-blue bob with a gold gem headpiece; two black flintlock pistols with gold barrels (design c092 #8).':
    'ชุดคลุมสีเขียวน้ำทะเลเข้มขลิบลายเกล็ดทอง ผ้าคลุมขนสัตว์ยาวสีดำสลับเขียวน้ำทะเล ผมบ๊อบสีน้ำเงินเข้มกับเครื่องประดับศีรษะทองฝังอัญมณี ปืนพกคาบศิลาสีดำลำกล้องทองสองกระบอก',
  // ---------------------------------------------------------------- voice + callouts
  'A scratch. I have survived worse - I raised Sun Ce.': 'แค่รอยถลอก ข้าเจอหนักกว่านี้มาแล้ว ข้าเลี้ยงซุนเซ็กมานะ',
  'Dark? A mother sees in the dark.': 'มืดหรือ? แม่ย่อมมองเห็นได้แม้ในความมืด',
  'Steady. The Sun family does not run.': 'ใจเย็น ตระกูลซุนไม่เคยหนี',
  'Banner of Wu, rise like the tiger!': 'ธงแห่งง่อ จงตั้งตระหง่านดั่งพยัคฆ์!',
  'The flag is ours. Well done, children.': 'ธงเป็นของเราแล้ว ทำได้ดีมากลูก ๆ',
  'They took our flag? Go and fetch it back.': 'พวกมันเอาธงเราไปหรือ? ไปเอาคืนมาเดี๋ยวนี้',
  'Up, child. Wu needs you.': 'ลุกขึ้นลูก ง่อยังต้องการเจ้า',
  'Ce... Quan... look after... Wu...': 'เซ็ก... กวน... ดูแล... ง่อด้วย...',
  'Two pistols, one lesson.': 'ปืนสองกระบอก บทเรียนเดียว',
  'I am Lady Wu, mother of Wu. Mind your manners.': 'ข้าคืองอก๊กไถ้ มารดาแห่งง่อ ระวังกิริยาของเจ้าด้วย',
  'Ten lessons - hold still!': 'สิบบทเรียน อยู่นิ่ง ๆ!',
  'The tigress leaps!': 'แม่พยัคฆ์กระโจน!',
  // ---------------------------------------------------------------- own kit (abilities_wuguotai.js)
  'Tiger Barrage': 'ห่ากระสุนพยัคฆ์',
  'TIGER BARRAGE!': 'ห่ากระสุนพยัคฆ์!',
  'Ten rapid shots from both pistols at ONE foe near the aim (up to 640 px); the bullets fly past other foes. Each hit: 8 dmg + BLEED +1 (her bleed stops at Lv 10).':
    'ยิงรัว 10 นัดจากปืนทั้งสองกระบอกใส่ศัตรูเป้าหมายเดียวที่ใกล้จุดเล็ง (ไกลสุด 640 px) กระสุนพุ่งผ่านศัตรูตัวอื่นไป นัดละ 8 ดาเมจ + เลือดไหล +1 ระดับ (เลือดไหลจากนางสูงสุด Lv 10)',
  "Tiger Mother's Storm": 'พายุมารดาพยัคฆ์',
  "TIGER MOTHER'S STORM!": 'พายุมารดาพยัคฆ์!',
  'She leaps to the chosen spot (up to 520 px), lands, then fires 5 rings of 16 bullets all around herself (r 280): 20 dmg + BLEED +1 per ring to every foe they reach (her bleed stops at Lv 10).':
    'กระโจนไปยังจุดที่เลือก (ไกลสุด 520 px) ลงสู่พื้น แล้วยิงกระสุนรอบตัว 5 วง วงละ 16 นัด (รัศมี 280) ศัตรูที่โดนรับ 20 ดาเมจ + เลือดไหล +1 ระดับต่อวง (เลือดไหลจากนางสูงสุด Lv 10)',
  'BLEED': 'เลือดไหล',
  'Tiger Gold': 'พยัคฆ์ทอง',
  'Azure Tide': 'คลื่นคราม',
  'Crimson Fang': 'เขี้ยวชาด',
  'Tiger Leap': 'พยัคฆ์กระโจน',
  'Tidal Vortex': 'วังวนกระแสน้ำ',
  'Jade Lotus': 'บัวหยก',
  // ---------------------------------------------------------------- camp chatter
  'Sun Ce charged everywhere. Sun Quan thought about everything. I did both.': 'ซุนเซ็กบุกไปทุกที่ ซุนกวนคิดทุกเรื่อง ข้าทำได้ทั้งสองอย่าง',
  'A tiger cub still needs its mother.': 'ลูกเสือก็ยังต้องมีแม่คอยดูแล',
  'I clean both pistols every evening, then I check my sons did their homework.': 'ทุกเย็นข้าเช็ดปืนทั้งสองกระบอก แล้วค่อยไปดูว่าลูก ๆ ทำการบ้านหรือยัง',
};
export default DICT;
