// Thai for HUA TUO ฮัวโต๋ (heroes.js HEROES.huatuo, C099, 2026-10-31): hero card, voice, camp chatter, costume names.
// Own kit (abilities_huatuo.js): Silver Needle / Jade Herb Circle / Heaven's Remedy, trait Pulse Reading, 3 skill looks + 3 ult designs.
// Keys = the exact English strings. ข้า / ท่าน (kind old physician, the divine doctor).
const DICT = {
  'Hua Tuo': 'ฮัวโต๋',
  'Divine Physician': 'หมอเทวดา',
  'The legendary physician of the Han, master of acupuncture, herbal medicine and the first surgery with mafeisan. Kind, wise and a little stubborn, he fights with a green feather whisk.':
    'แพทย์ในตำนานแห่งราชวงศ์ฮั่น ปรมาจารย์การฝังเข็ม สมุนไพร และการผ่าตัดด้วยยาชาหมาเฟ่ยซ่าน ใจดี รอบรู้ และดื้อเล็กน้อย เขาต่อสู้ด้วยแส้ขนนกสีเขียว',
  'Ranged Magic / Group Healer / Healing Weather': 'เวทระยะไกล / ฮีลหมู่ / สภาพอากาศฮีล',
  // ---------------------------------------------------------------- kit (abilities_huatuo.js)
  'Pulse Reading': 'จับชีพจร',
  'His Jade Herb Circle heals 25% more on allies below 50% HP.': 'วงสมุนไพรหยกของเขาฮีลเพิ่ม 25% ให้พันธมิตรที่ HP ต่ำกว่า 50%',
  'Silver Needle': 'เข็มเงินวิเศษ',
  'A thin glowing green acupuncture needle of light from his whisk (760 px): 12 magic dmg.': 'เข็มฝังเข็มแสงสีเขียวเรืองแสงพุ่งจากแส้ขนนก (760 px): ดาเมจเวท 12',
  'Jade Herb Circle': 'วงสมุนไพรหยก',
  'A glowing green healing aura opens on the ground at the aim (650 px, r 180) for 3 s: every ally inside heals 24 + 2 x INT HP at once, then 3 + 0.4 x INT HP every 1 s while standing in it. Tap or aim at nobody hurt = the spot with the most hurt allies.':
    'ออร่าฮีลสีเขียวเรืองแสงเปิดบนพื้นตรงจุดเล็ง (650 px, รัศมี 180) 3 วิ: พันธมิตรทุกคนในวงฟื้น HP 24 + 2 x INT ทันที แล้วฟื้นอีก 3 + 0.4 x INT ทุก 1 วิ ขณะยืนอยู่ในวง แตะหรือเล็งจุดที่ไม่มีใครบาดเจ็บ = ลงจุดที่มีพันธมิตรบาดเจ็บมากที่สุด',
  "Heaven's Remedy": 'โอสถสวรรค์',
  'Healing weather for 10 s: glowing green + signs float over the whole map and EVERY ally heals INT/2 HP every 2 s (5 times).':
    'สภาพอากาศฮีล 10 วิ: เครื่องหมาย + สีเขียวเรืองแสงลอยทั่วทั้งแผนที่ พันธมิตร "ทุกคน" ฟื้น HP เท่ากับ INT/2 ทุก 2 วิ (5 ครั้ง)',
  'JADE HERB CIRCLE': 'วงสมุนไพรหยก',
  "HEAVEN'S REMEDY": 'โอสถสวรรค์',
  // looks (stats.skill.style / stats.ult.style)
  'Jade Herb': 'สมุนไพรหยก',
  'Golden Needle': 'เข็มทอง',
  'Spirit Gourd': 'น้ำเต้าวิเศษ',
  'Jade Cross Rain': 'ฝนกากบาทหยก',
  'Herbal Breeze': 'สายลมสมุนไพร',
  'Lotus Light Sky': 'ฟ้าโคมบัว',
  'Herbs of the mountain - heal!': 'สมุนไพรแห่งขุนเขา จงรักษา!',
  'Heaven, send down your medicine!': 'สวรรค์เอ๋ย จงประทานโอสถลงมา!',
  // ---------------------------------------------------------------- voice + callouts
  'Only a scratch. I have stitched worse.': 'แค่รอยขีดข่วน ข้าเย็บแผลที่หนักกว่านี้มาแล้ว',
  'Darkness? A good doctor works by touch.': 'มืดหรือ? หมอที่ดีรักษาด้วยสัมผัสก็ได้',
  'Breathe deeply, everyone. A calm pulse wins battles.': 'หายใจลึก ๆ ทุกคน ชีพจรที่สงบย่อมชนะศึก',
  'Rise, banner, strong as a healthy heart.': 'ธงเอ๋ย จงตั้งตระหง่าน แข็งแรงดั่งหัวใจที่ดี',
  'The flag is ours. Good medicine.': 'ธงเป็นของเราแล้ว ยาดีจริง ๆ',
  'They took our flag? Then we cure that quickly.': 'พวกมันยึดธงเราหรือ? งั้นก็รักษาให้หายโดยเร็ว',
  'Up you get. Doctor\'s orders.': 'ลุกขึ้นเถิด นี่คือคำสั่งหมอ',
  'Even a doctor... needs rest...': 'แม้แต่หมอ... ก็ต้องพักบ้าง...',
  'Your sickness is cured - permanently.': 'โรคของเจ้าหายขาดแล้ว ตลอดกาล',
  'I am Hua Tuo, a humble doctor. Show me your tongue.': 'ข้าคือฮัวโต๋ หมอผู้ต่ำต้อย แลบลิ้นให้ข้าดูหน่อย',
  // ---------------------------------------------------------------- camp chatter
  'Move like the five animals - tiger, deer, bear, ape and bird - and you will live long.': 'ขยับกายดั่งสัตว์ห้าชนิด เสือ กวาง หมี ลิง และนก แล้วท่านจะอายุยืน',
  'A headache? I could open your skull... no? Then drink this tea.': 'ปวดหัวหรือ? ข้าผ่ากะโหลกให้ได้นะ... ไม่เอาหรือ? งั้นดื่มชานี้แทน',
  'Herbs heal the body. Kind words heal the heart.': 'สมุนไพรรักษากาย คำพูดดี ๆ รักษาใจ',
  // ---------------------------------------------------------------- costumes (data/skins.js SKINS.huatuo)
  'Feather Cape Healer': 'หมอเสื้อคลุมขนนก',
  'Pale green physician robe with a golden-brown feather rain-cape, a herb pouch, grey hair in a bun under a tall black scholar hat with a green gem, a green feather whisk with a wooden handle (design c099_huatuo #7).':
    'ชุดแพทย์สีเขียวอ่อนกับเสื้อคลุมกันฝนขนนกสีน้ำตาลทอง ถุงสมุนไพร ผมสีเทามุ่นมวยใต้หมวกบัณฑิตทรงสูงสีดำประดับอัญมณีเขียว ถือแส้ขนนกสีเขียวด้ามไม้ (แบบ c099_huatuo #7)',
  'Emerald Cloud': 'เมฆมรกต',
  'Ornate dark green robe with gold cloud patterns, a black cape with a jagged gold hem, long wavy grey hair under a tall black scholar hat with a green gem, a big green feather whisk with a gold handle (design c099_huatuo #10).':
    'ชุดคลุมสีเขียวเข้มลายเมฆทอง เสื้อคลุมดำชายหยักขลิบทอง ผมสีเทายาวหยักศกใต้หมวกบัณฑิตทรงสูงสีดำประดับอัญมณีเขียว ถือแส้ขนนกสีเขียวด้ามทองอันใหญ่ (แบบ c099_huatuo #10)',
};
export default DICT;
