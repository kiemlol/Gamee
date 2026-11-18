// Thai for ZHEN JI เอียนสี (heroes.js HEROES.zhenji, 2026-10-31): hero card, voice, camp chatter.
// Kit (abilities_zhenji.js): Bubble Shot / Bubble Orb (WET Lv5) / Bubble Rain (weather, INT/2 + WET), trait Grace of the Luo.
// Keys = the exact English strings. ข้า / ท่าน (graceful court lady).
const DICT = {
  'Zhen Ji': 'เอียนสี',
  'Lady of the Luo': 'เทพธิดาแห่งลั่วสุ่ย',
  'Lady Zhen of Wei, the most beautiful lady of the Three Kingdoms, a poet and a musician with a red rose in her hair. Calm, graceful and a little mysterious, she fights with magic through her ornate golden staff.':
    'นางเอียนแห่งวุยก๊ก หญิงงามที่สุดในยุคสามก๊ก กวีและนักดนตรีผู้ประดับกุหลาบแดงบนเรือนผม สุขุม สง่างาม และลึกลับเล็กน้อย นางต่อสู้ด้วยเวทมนตร์ผ่านคทาทองอันวิจิตร',
  'Ranged Magic / Wet / Weather': 'เวทระยะไกล / ติดเปียก / สภาพอากาศ',
  // ---------------------------------------------------------------- kit
  'Grace of the Luo': 'สง่างามแห่งลั่วสุ่ย',
  'Her Bubble Shots and Bubble Orb deal 15% more damage to WET foes.': 'กระสุนฟองและลูกแก้วฟองของนางทำดาเมจแรงขึ้น 15% ใส่ศัตรูที่ติดเปียก',
  'Bubble Shot': 'กระสุนฟอง',
  'A small glowing bubble from her staff (760 px): 12 magic dmg.': 'ฟองเรืองแสงเล็กๆ จากคทา (760 px): ดาเมจเวท 12',
  'Bubble Orb': 'ลูกแก้วฟองพลัง',
  'Launches a big round glowing bubbly orb that flies at the foe nearest the aim (780 px) and homes in: 40 magic dmg and WET Lv5. It bursts into bubbles: foes within 80 px take 40% of it.':
    'ปล่อยลูกแก้วพลังกลมใหญ่เรืองแสงมีฟองหมุนอยู่ข้างใน พุ่งตามศัตรูที่ใกล้จุดเล็งที่สุด (780 px): ดาเมจเวท 40 และติดเปียกเลเวล 5 แล้วแตกเป็นฟองกระจาย: ศัตรูในระยะ 80 px โดน 40% ของดาเมจ',
  'BUBBLE ORB': 'ลูกแก้วฟองพลัง',
  'Bubble Rain': 'ฝนฟองหลากสี',
  'Weather: for 8 s glowing bubbles of many colours rise over the whole battlefield. Every 1 s EVERY foe on the map takes INT/2 damage that pierces everything (no armour, block or crit) and gets WET +1. Casting again refreshes it.':
    'สภาพอากาศ: 8 วิ ฟองเรืองแสงหลากสีลอยขึ้นทั่วสนามรบ ทุก 1 วิ ศัตรูทุกตัวในแมพโดนดาเมจ INT/2 ทะลุทุกอย่าง (ไม่คิดเกราะ บล็อก คริ) และติดเปียก +1 ใช้ซ้ำจะรีเฟรชเวลา',
  'BUBBLE RAIN': 'ฝนฟองหลากสี',
  'BUBBLE RAIN!': 'ฝนฟองหลากสี!',
  'BUBBLE ORB!': 'ลูกแก้วฟองพลัง!',
  'Rainbow Pastel': 'พาสเทลสายรุ้ง',
  'Violet Rose': 'กุหลาบม่วง',
  'Aqua Pearl': 'ไข่มุกฟ้าใส',
  // ---------------------------------------------------------------- voice
  'A petal falls... but the rose still stands.': 'กลีบหนึ่งร่วงหล่น... แต่กุหลาบยังคงตั้งตระหง่าน',
  'Even the river Luo is dark at night. I am not afraid.': 'แม้แม่น้ำลั่วยามค่ำก็มืดมิด ข้าไม่กลัวหรอก',
  'Stay near me. My staff still shines.': 'อยู่ใกล้ข้าไว้ คทาของข้ายังส่องแสงอยู่',
  'Rise, banner, like the morning mist on the Luo.': 'ธงเอ๋ย จงตั้งขึ้นดั่งหมอกยามเช้าเหนือแม่น้ำลั่ว',
  'The flag is ours. How lovely.': 'ธงเป็นของเราแล้ว ช่างงดงามนัก',
  'They took our flag? How rude.': 'พวกมันชิงธงเราไปหรือ? ช่างไร้มารยาทนัก',
  'Rise. A rose does not wilt so soon.': 'ลุกขึ้นเถิด กุหลาบไม่เหี่ยวเฉาเร็วเพียงนั้น',
  'The rose... is falling...': 'กุหลาบ... กำลังร่วงโรย...',
  'Gently now.': 'เบามือหน่อยนะ',
  'Zhen Ji of Wei. A pleasure.': 'ข้าคือเอียนสีแห่งวุยก๊ก ยินดีที่ได้พบ',
  'Bubble Orb!': 'ลูกแก้วฟองพลัง!',
  'Bubble Rain! Let it pour.': 'ฝนฟองหลากสี! โปรยลงมาเถิด',
  // ---------------------------------------------------------------- camp chatter
  'A poem a day keeps the war away. Mostly.': 'กลอนวันละบทช่วยให้สงครามห่างไกล ส่วนใหญ่นะ',
  'This rose never fades. I asked it nicely.': 'กุหลาบดอกนี้ไม่เคยโรย ข้าขอมันดี ๆ',
  'They call me the Lady of the Luo. I have never once fallen in it.': 'ผู้คนเรียกข้าว่าเทพธิดาแห่งลั่วสุ่ย ทั้งที่ข้าไม่เคยตกลงไปในแม่น้ำนั้นสักครั้ง',
};
export default DICT;
