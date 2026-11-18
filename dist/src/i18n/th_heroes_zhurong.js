// Thai for LADY ZHURONG จกหยง (heroes.js HEROES.zhurong, C043, 2026-10-31): hero card, voice, ability callouts, camp chatter.
// Kit = her own (abilities_zhurong.js): Fire Shadow + Flying Blade Storm + trait Queen's Double; the basic Twin Fang is in th_v10_thief.js.
// Keys = the exact English strings. ข้า / เจ้า (proud fierce southern queen).
const DICT = {
  'Lady Zhurong': 'จกหยง',
  'Fire Queen of the Nanman': 'ราชินีเพลิงแห่งน่ำมัน',
  'The fierce warrior queen of the southern tribes, wife of Meng Huo, said to descend from the fire god. The only woman who rode to war in the tale - she even captured two Shu generals.':
    'ราชินีนักรบผู้ดุดันแห่งชนเผ่าทางใต้ ภรรยาของเบ้งเฮ็ก ว่ากันว่าสืบเชื้อสายจากเทพแห่งไฟ เป็นหญิงเพียงคนเดียวในเรื่องที่ออกรบเอง ถึงขั้นจับขุนพลจ๊กได้ถึงสองคน',
  // ---------------------------------------------------------------- own kit (abilities_zhurong.js; basic Twin Fang = th_v10_thief.js)
  'Melee / Stealth / Area Bleed': 'ระยะประชิด / หายตัว / เลือดไหลวงกว้าง',
  "Queen's Double": 'ดับเบิ้ลราชินี',
  'Like a THIEF: every basic hit has a 30% chance to hit DOUBLE (x2 damage).': 'ตีดับเบิ้ลแบบโจร: การโจมตีปกติทุกครั้งมีโอกาส 30% ตีดับเบิ้ล (ดาเมจ x2)',
  'Fire Shadow': 'เงาเพลิง',
  'She vanishes for 5 s: targeted physical and magic attacks miss her (area attacks still hit and reveal her). For the whole 5 s: move speed +25% and Critical +20.':
    'หายตัว 5 วิ: การโจมตีกายภาพและเวทแบบเล็งเป้าไม่โดนนาง (สกิลหมู่ (กายภาพหรือเวท) ยังโดนและทำให้นางปรากฏตัว) ตลอด 5 วิ: ความเร็วในการเคลื่อนที่ +25% และคริติคอล +20',
  'FIRE SHADOW!': 'เงาเพลิง!',
  'Flying Blade Storm': 'พายุใบมีดบิน',
  'Spinning blades fly out all around her body in 3 waves: each wave hits every foe within 230 px for 22 dmg, SLOWS it 25% for 3 s and adds BLEED +2 levels.':
    'ปล่อยใบมีดหมุนรอบตัว 3 ครั้ง: แต่ละครั้งโจมตีศัตรูทุกตัวในระยะ 230 px 22 ดาเมจ ทำให้ช้าลง 25% 3 วิ และติดเลือดไหล +2 ระดับ',
  'FLYING BLADE STORM!': 'พายุใบมีดบิน!',
  'Now you see me... now you burn!': 'เห็นข้าแล้วสินะ... ทีนี้ก็มอดไหม้ซะ!',
  // ---------------------------------------------------------------- looks (HEROES.zhurong.looks: designs 2 / 6 / 9 / 10)
  'Leopard Cape': 'ผ้าคลุมเสือดาว',
  'Feather Crown': 'มงกุฎขนนก',
  'Jungle Flame Katars': 'กะตาร์เปลวไฟแห่งพงไพร',
  'Sun Guard Katars': 'กะตาร์สุริยัน',
  // ---------------------------------------------------------------- voice + callouts
  'A queen of the south does not fall so easily.': 'ราชินีแห่งแดนใต้ไม่ล้มง่ายๆ หรอก',
  'The jungle is darker than this.': 'ป่าดงดิบยังมืดกว่านี้อีก',
  'Fire god, give me strength!': 'เทพแห่งไฟ ประทานพลังให้ข้าด้วย!',
  'Fire of my fathers, guard this flag.': 'ไฟแห่งบรรพชน โปรดคุ้มครองธงผืนนี้',
  'The flag belongs to the Nanman now!': 'ธงนี้เป็นของน่ำมันแล้ว!',
  'Take it back - burn their camp!': 'ชิงคืนมา เผาค่ายพวกมันซะ!',
  'Up! The fire still burns.': 'ลุกขึ้น! ไฟยังไม่มอด',
  'Husband... I...': 'ท่านพี่... ข้า...',
  'Too slow for the south!': 'ช้าเกินไปสำหรับแดนใต้!',
  'I am Zhurong, queen of the Nanman.': 'ข้าคือจกหยง ราชินีแห่งน่ำมัน',
  'Flying blades!': 'มีดบิน!',
  // ---------------------------------------------------------------- camp chatter
  'Meng Huo was captured seven times. I only needed one try to catch two Shu generals.': 'เบ้งเฮ็กโดนจับไปเจ็ดครั้ง ส่วนข้าลองครั้งเดียวก็จับขุนพลจ๊กได้สองคน',
  'My blades fly faster than any spear.': 'มีดของข้าบินเร็วกว่าทวนเล่มไหนๆ',
  'In the south we fight beside elephants. Here you only have horses?': 'ที่แดนใต้เรารบเคียงข้างช้าง ที่นี่มีแค่ม้าเองหรือ?',
};
export default DICT;
