// Thai for SIMA HUI สุมาเต็กโช (heroes.js HEROES.simahui, C098, 2026-10-31): hero card, voice, camp chatter, costume names.
// Kit (abilities_simahui.js = Invo's mechanics, new looks): Mirror Glint / Water Mirror Wave (stun 3 s + push 260 px) / Mirror Star (falls + rolls
// + burn), trait Mirror's Insight; skill looks a/b/c (SMH_LOOK) + ult designs a/b/c (SMH_ULT).
// Keys = the exact English strings. ข้า / ท่าน (calm hermit sage 'Water Mirror' who always says "ดี ดี").
const DICT = {
  'Sima Hui': 'สุมาเต็กโช',
  'Water Mirror Sage': 'ปราชญ์กระจกวารี',
  "The hermit sage called Water Mirror, who saw the genius of Zhuge Liang and Pang Tong and sent Liu Bei to find them. Calm, far-seeing and a little mysterious, he fights with orb-staff magic.":
    'ปราชญ์สันโดษผู้ได้ฉายาว่ากระจกวารี ผู้มองเห็นอัจฉริยภาพของขงเบ้งและบังทอง และชี้ทางให้เล่าปี่ไปตามหา สุขุม มองการณ์ไกล และลึกลับเล็กน้อย เขาต่อสู้ด้วยเวทจากไม้เท้าลูกแก้ว',
  // ---------------------------------------------------------------- kit (abilities_simahui.js)
  "Mirror's Insight": 'ญาณกระจกวารี',
  'His hits deal +15% damage to foes that are stunned or burning.': 'การโจมตีของเขาทำดาเมจแรงขึ้น 15% ใส่ศัตรูที่ติดสตั้นหรือติดไฟอยู่',
  'Mirror Glint': 'ประกายคันฉ่อง',
  'A small glowing mirror-crescent of light from his staff (780 px): 12 magic dmg.': 'แสงจันทร์เสี้ยวคันฉ่องเล็ก ๆ เรืองแสงพุ่งจากไม้เท้า (780 px): ดาเมจเวท 12',
  'Water Mirror Wave': 'คลื่นกระจกวารี',
  'Sweeps a glowing crescent wave of mirror-light 900 px forward (200 px wide). Every foe it reaches takes 30 dmg, CANNOT ACT for 3 s and is slowly pushed back 260 px along the wave over those 3 s (bosses shorter).':
    'กวาดคลื่นแสงคันฉ่องรูปจันทร์เสี้ยวเรืองแสงพุ่งไปข้างหน้า 900 px (กว้าง 200 px) ศัตรูทุกตัวที่คลื่นไปถึงโดนดาเมจ 30 ขยับตัวไม่ได้ 3 วิ และถูกคลื่นค่อย ๆ ดันถอยหลังไป 260 px ตลอด 3 วินั้น (บอสสั้นกว่า)',
  'WATER MIRROR WAVE': 'คลื่นกระจกวารี',
  'MIRRORED': 'ติดเงาคันฉ่อง',
  'Mirror Star': 'ดาราคันฉ่อง',
  'A blazing star falls on the aim point (r 150, up to 760 px away): 50 dmg and sets foes ON FIRE (8/s for 3 s). Then it ROLLS 650 px onward in the cast direction over 1.5 s: every foe it rolls over takes 20 dmg and burns. Each contact restarts the burn timer, so foes pushed by the Water Mirror Wave are hit again and again as it rolls through them.':
    'ดวงดาวลุกโชนตกลงที่จุดเล็ง (รัศมี 150 ไกลสุด 760 px): ดาเมจ 50 และทำให้ศัตรูติดไฟ (8/วิ นาน 3 วิ) จากนั้นจะกลิ้งต่อไปอีก 650 px ตามทิศที่ร่ายใน 1.5 วิ ศัตรูทุกตัวที่โดนกลิ้งทับโดนดาเมจ 20 และติดไฟ ทุกครั้งที่โดนจะรีเซ็ตเวลาติดไฟใหม่ ศัตรูที่ถูกคลื่นกระจกวารีดันอยู่จึงโดนซ้ำแล้วซ้ำเล่าขณะดาวกลิ้งผ่าน',
  'MIRROR STAR': 'ดาราคันฉ่อง',
  'Water Mirror': 'กระจกวารี',
  'Crimson Moon': 'จันทร์ชาด',
  'Ink Moon': 'จันทร์หมึก',
  'Crimson Comet': 'ดาวหางชาด',
  'Mirror Moon': 'จันทร์คันฉ่อง',
  'Ink Phoenix Star': 'ดาราหงส์หมึก',
  'Still water, show them their reflection!': 'น้ำนิ่งเอ๋ย จงสะท้อนเงาพวกมันให้เห็น!',
  'A star falls from the mirror sky - roll on!': 'ดวงดาวร่วงจากฟ้าคันฉ่อง - กลิ้งไปเลย!',
  // ---------------------------------------------------------------- voice + callouts
  'A small wound. The mirror is only scratched.': 'แผลเล็กน้อย กระจกแค่มีรอยขีดเท่านั้น',
  'Darkness? Still water shows the way even at night.': 'มืดหรือ? น้ำนิ่งยังส่องทางได้แม้ยามราตรี',
  'Be calm, friends. A still mind sees clearly.': 'ใจเย็นไว้สหาย จิตที่สงบย่อมมองเห็นชัด',
  'Rise, banner, clear as the water mirror.': 'ธงเอ๋ย จงตั้งตระหง่าน ใสกระจ่างดั่งกระจกวารี',
  'The flag is ours. Good, good.': 'ธงเป็นของเราแล้ว ดี ดี',
  'They took our flag? Then we take it back, calmly.': 'พวกมันยึดธงเราหรือ? งั้นก็ยึดคืนมา อย่างใจเย็น',
  'Get up, my friend. Your road is not finished.': 'ลุกขึ้นเถิดสหาย เส้นทางของท่านยังไม่จบ',
  'The mirror... clouds over...': 'กระจก... ขุ่นมัวแล้ว...',
  'I saw that coming.': 'ข้ามองเห็นอยู่แล้ว',
  'I am Sima Hui. Good, good - well met.': 'ข้าคือสุมาเต็กโช ดี ดี ยินดีที่ได้พบ',
  // ---------------------------------------------------------------- camp chatter
  'I only say "good, good". It keeps me out of trouble.': 'ข้าพูดแต่ "ดี ดี" ทำให้ไม่ต้องเดือดร้อนเรื่องใคร',
  'A sleeping dragon and a young phoenix - find either one and you win the realm.': 'มังกรหลับกับหงส์อ่อน ได้ผู้ใดผู้หนึ่งก็ครองแผ่นดินได้',
  'Still water reflects the whole sky. Be still, and you will see.': 'น้ำนิ่งสะท้อนทั้งฟ้า จงนิ่ง แล้วท่านจะมองเห็น',
  // ---------------------------------------------------------------- costumes (data/skins.js SKINS.simahui)
  'Silver Mirror': 'กระจกเงิน',
  'Crimson Crescent': 'จันทร์เสี้ยวชาด',
  'Star Seer': 'ผู้หยั่งดารา',
  'Crimson scholar robe with gold swirls and black trim, a short purple cape, red hair in a high ponytail with a gold clasp, a long gold staff with a red orb before a silver mirror disc (design c098_simahui #2).':
    'ชุดบัณฑิตสีชาดลายวงทองขลิบดำ ผ้าคลุมสั้นสีม่วง ผมแดงมัดหางม้าสูงพร้อมปิ่นทอง ไม้เท้าทองยาวมีลูกแก้วแดงหน้าจานกระจกเงิน (แบบ c098_simahui #2)',
  'Red-and-black layered robe with gold cloud patterns and a long black-and-purple cape, a high red ponytail with a gold crown, a black staff with a gold crescent holding a red orb (design c098_simahui #3).':
    'ชุดคลุมซ้อนชั้นแดงดำลายเมฆทอง ผ้าคลุมยาวดำม่วง ผมแดงมัดหางม้าสูงพร้อมมงกุฎทอง ไม้เท้าดำหัวจันทร์เสี้ยวทองประคองลูกแก้วแดง (แบบ c098_simahui #3)',
  'Red-and-gold robe with star embroidery and a black hooded cape, short messy red hair, a black-and-gold staff with a gold ring head holding a glowing red star-orb (design c098_simahui #7).':
    'ชุดคลุมแดงทองปักลายดาว ผ้าคลุมมีฮู้ดสีดำ ผมแดงสั้นยุ่ง ไม้เท้าดำทองหัวห่วงทองประคองลูกแก้วดาวแดงเรืองแสง (แบบ c098_simahui #7)',
};
export default DICT;
