// Thai for CAI WENJI ไช่เหวินจี (heroes.js HEROES.caiwenji, C045, 2026-10-31): hero card, voice, camp chatter, costumes.
// Kit (abilities_caiwenji.js): Water Note / Whirlpool (pull 5 s) / Tidal Burst (WET Lv10 + STUN 2 s), trait Flowing Verse; looks a/b/c.
// Keys = the exact English strings. ข้า / ท่าน (gentle poet-musician).
const DICT = {
  'Cai Wenji': 'ไช่เหวินจี',
  'Poet of the Han': 'กวีแห่งราชวงศ์ฮั่น',
  'Cai Yan of the Han, the great poet and musician who came home from the northern steppes. Gentle and wise, she fights with magic through her painted folding fan.':
    'ไช่เอี๋ยนแห่งราชวงศ์ฮั่น กวีและนักดนตรีผู้ยิ่งใหญ่ที่กลับคืนสู่บ้านเกิดจากทุ่งหญ้าทางเหนือ อ่อนโยนและเฉลียวฉลาด นางต่อสู้ด้วยเวทมนตร์ผ่านพัดจีบลายวาด',
  'Ranged Magic / Pull / Wet Control': 'เวทระยะไกล / ดูดศัตรู / ติดเปียก',
  // ---------------------------------------------------------------- kit
  'Flowing Verse': 'บทกวีสายน้ำ',
  'Her Water Notes deal 20% more damage to foes caught in her Whirlpool.': 'โน้ตสายน้ำของนางทำดาเมจแรงขึ้น 20% ใส่ศัตรูที่ติดอยู่ในน้ำวน',
  'Water Note': 'โน้ตสายน้ำ',
  'A small glowing water orb from her fan (760 px): 12 magic dmg.': 'ลูกน้ำเรืองแสงเล็กๆ จากพัด (760 px): ดาเมจเวท 12',
  'Whirlpool': 'น้ำวนเรืองแสง',
  'Opens a glowing water whirlpool on the ground at the aim (700 px, r 190) for 5 s: foes on the ground inside are pulled toward its centre (bosses much less, flyers not at all) and take 10 magic dmg every 1 s.':
    'เปิดน้ำวนเรืองแสงบนพื้นตรงจุดเล็ง (700 px รัศมี 190) นาน 5 วิ: ศัตรูบนพื้นในวงจะถูกดูดเข้าหาศูนย์กลาง (บอสโดนดูดน้อยกว่ามาก ตัวที่บินอยู่ไม่โดนดูด) และโดนดาเมจเวท 10 ทุก 1 วิ',
  'WHIRLPOOL': 'น้ำวนเรืองแสง',
  'Tidal Burst': 'ระเบิดกระแสน้ำ',
  'Water rises into a huge glowing sphere at the aim (650 px), then bursts: every foe within 230 px takes 120 magic dmg, is soaked to WET Lv10 and STUNNED for 2 s (bosses shorter).':
    'สายน้ำพุ่งขึ้นรวมเป็นทรงกลมเรืองแสงขนาดใหญ่ตรงจุดเล็ง (650 px) แล้วระเบิดออก: ศัตรูทุกตัวในระยะ 230 px โดนดาเมจเวท 120 ติดเปียกเลเวล 10 และสตั้น 2 วิ (บอสสั้นกว่า)',
  'TIDAL BURST': 'ระเบิดกระแสน้ำ',
  'Moonlit Tide': 'กระแสน้ำใต้แสงจันทร์',
  'Sapphire Deep': 'ห้วงน้ำไพลิน',
  'Plum Spring': 'ธารน้ำดอกเหมย',
  'Tidal Fountain': 'น้ำพุกระแสน้ำ',
  'Water Dragon': 'มังกรวารี',
  'Lotus Tsunami': 'บัวสึนามิ',
  // ---------------------------------------------------------------- costumes (data/skins.js SKINS.caiwenji)
  'Plum Blossom Fan': 'พัดดอกเหมย',
  'Amethyst Song': 'บทเพลงอเมทิสต์',
  'Silver Plum': 'เหมยเงิน',
  'Purple-and-lilac robe with gold cloud patterns, a red sash and a short purple cape, a high ponytail with a gold-emerald crown, a large folding fan painted with plum blossoms (design c045_caiwenji #1).':
    'ชุดคลุมม่วงไลแลคลายเมฆทอง ผ้าคาดเอวแดงกับผ้าคลุมไหล่สีม่วง ผมหางม้าสูงกับมงกุฎทองมรกต พัดจีบใหญ่วาดลายดอกเหมย',
  'White robe with purple string-music embroidery and a gold belt, long straight dark hair with a gold headband, a short gold sceptre with a purple amethyst (design c045_caiwenji #7).':
    'ชุดคลุมขาวปักลายพิณสีม่วงกับเข็มขัดทอง ผมยาวตรงสีเข้มกับคาดผมทอง คทาสั้นสีทองประดับอเมทิสต์สีม่วง',
  'Light purple robe with silver plum-blossom patterns and a red sash, long wavy brown hair with a white plum blossom, a short silver sceptre with a deep-blue sapphire (design c045_caiwenji #10).':
    'ชุดคลุมม่วงอ่อนลายดอกเหมยสีเงินกับผ้าคาดเอวแดง ผมยาวลอนสีน้ำตาลประดับดอกเหมยขาว คทาสั้นสีเงินประดับไพลินสีน้ำเงินเข้ม',
  // ---------------------------------------------------------------- voice + callouts
  'A broken string... but the song goes on.': 'สายพิณขาดไปเส้นหนึ่ง... แต่บทเพลงยังดำเนินต่อ',
  'I have crossed the northern dark before.': 'ข้าเคยข้ามความมืดแห่งแดนเหนือมาแล้ว',
  'Steady... play the next note.': 'ใจเย็นไว้... บรรเลงโน้ตถัดไป',
  'Rise, banner, like a song over the steppe.': 'จงโบกสะบัด ธงเอ๋ย ดั่งบทเพลงเหนือทุ่งหญ้า',
  'The flag is ours. A fine verse.': 'ธงเป็นของเราแล้ว ช่างเป็นบทกวีที่งดงาม',
  'They took our flag? That is a sad song.': 'พวกมันชิงธงเราไปหรือ? ช่างเป็นบทเพลงที่เศร้านัก',
  'Rise. The music is not over.': 'ลุกขึ้นเถิด บทเพลงยังไม่จบ',
  'The song... ends...': 'บทเพลง... จบลงแล้ว...',
  'The last note.': 'โน้ตสุดท้าย',
  'Cai Wenji. Poet, musician - and today, your mage.': 'ข้าคือไช่เหวินจี กวี นักดนตรี และวันนี้ เป็นนักเวทของท่าน',
  'Flow, and be still.': 'ไหลวนไป แล้วหยุดนิ่ง',
  'Hear the tide sing!': 'จงฟังบทเพลงแห่งกระแสน้ำ!',
  // ---------------------------------------------------------------- camp chatter
  'I once wrote eighteen songs for one sad journey. This march needs only one.': 'ข้าเคยแต่งเพลงสิบแปดบทให้การเดินทางอันเศร้าครั้งเดียว การเดินทัพครั้งนี้ต้องการเพียงบทเดียว',
  'A fan is a small sky. I open it and the wind listens.': 'พัดคือท้องฟ้าผืนเล็ก เมื่อข้าคลี่มันออก สายลมก็รับฟัง',
  'My father lost his books. I wrote four hundred of them back from memory.': 'ตำราของท่านพ่อสูญหายไป ข้าเขียนคืนมาสี่ร้อยเล่มจากความทรงจำ',
};
export default DICT;
