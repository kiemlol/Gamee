// Thai for LADY CAI ชัวฮูหยิน (heroes.js HEROES.caifuren, C095, 2026-10-31): hero card, voice, camp chatter, costume names.
// Own kit (abilities_caifuren.js; was the mageice kitId): Plum Petal / Butterfly Waltz / Blossom Snare, trait Spring Overflow,
// 3 skill looks + 3 ult designs. MAIN look = design #3 Golden Phoenix (swap_main_cfr3.py); #8 = costume plumfan, #6 = hanriver.
// Keys = the exact English strings. ข้า / ท่าน (clever, sweet-smiling, a little scheming lady of Jing province).
const DICT = {
  'Lady Cai': 'ชัวฮูหยิน',
  'Plum Fan of Jing': 'พัดเหมยแห่งเกงจิ๋ว',
  "Liu Biao's clever and ambitious wife, sister of Cai Mao, the true power behind the court of Jing province. Sweet smile, sharp mind - she fights with a golden phoenix fan.":
    'ภรรยาผู้เฉลียวฉลาดและทะเยอทะยานของเล่าเปียว น้องสาวของชัวมอ ผู้กุมอำนาจที่แท้จริงในราชสำนักเกงจิ๋ว รอยยิ้มหวาน แต่ความคิดเฉียบคม นางต่อสู้ด้วยพัดหงส์ทอง',
  'Ranged Magic / Aura Healer / Life Drain': 'เวทระยะไกล / ออร่าฮีล / ดูดเลือด',
  // ---------------------------------------------------------------- kit (abilities_caifuren.js)
  'Spring Overflow': 'วสันต์ล้นเปี่ยม',
  'Life she drains while already at full HP is not wasted: half of it heals the most-hurt ally within 300 px.':
    'เลือดที่นางดูดมาตอน HP เต็มแล้วจะไม่สูญเปล่า: ครึ่งหนึ่งไปฮีลพันธมิตรที่บาดเจ็บหนักที่สุดในระยะ 300 px',
  'Plum Petal': 'กลีบเหมย',
  'A glowing petal of light from her fan (760 px): 12 magic dmg.': 'กลีบดอกไม้แสงเรืองรองพุ่งจากพัด (760 px): ดาเมจเวท 12',
  'Butterfly Waltz': 'ระบำผีเสื้อ',
  'Glowing multi-coloured butterflies dance around her for 8 s (an aura that follows her, r 220): every 1 s she and every ally inside heal 1% of their max HP.':
    'ผีเสื้อหลากสีเรืองแสงร่ายรำรอบตัวนาง 8 วิ (ออร่าติดตัว รัศมี 220): ทุก 1 วิ ตัวนางและพันธมิตรทุกคนในวงฟื้น HP 1% ของ HP สูงสุด',
  'Blossom Snare': 'บุปผาพันธนาการ',
  'Glowing flowers bloom on the ground at the aim (700 px, r 200) and GRAB every foe inside: rooted for 5 s, and every 1 s each loses 1% of its max HP (bosses 0.5%), which heals Lady Cai.':
    'ดอกไม้เรืองแสงบานบนพื้นตรงจุดเล็ง (700 px, รัศมี 200) "จับ" ศัตรูทุกตัวในวง: ถูกตรึงเดินไม่ได้ 5 วิ และทุก 1 วิ เสีย HP 1% ของ HP สูงสุด (บอส 0.5%) ซึ่งไหลมาฮีลชัวฮูหยิน',
  'BUTTERFLY WALTZ': 'ระบำผีเสื้อ',
  'BLOSSOM SNARE': 'บุปผาพันธนาการ',
  'GRABBED': 'โดนจับ',
  // looks (stats.skill.style / stats.ult.style)
  'Rainbow Wings': 'ปีกสายรุ้ง',
  'Painted Fan Butterflies': 'ผีเสื้อพัดวาด',
  'Spirit Light Butterflies': 'ผีเสื้อวิญญาณแสง',
  'Plum Blossom Snare': 'บ่วงดอกเหมย',
  'Peony Bloom Trap': 'กับดักโบตั๋น',
  'Jade Lotus Bind': 'บัวหยกพันธนาการ',
  'Dance, little butterflies!': 'ร่ายรำเถิด ผีเสื้อน้อย!',
  'Bloom, and hold them fast!': 'จงบาน แล้วรัดพวกมันไว้ให้แน่น!',
  // ---------------------------------------------------------------- costumes (data/skins.js SKINS.caifuren)
  'Plum Blossom Fan': 'พัดดอกเหมย',
  'Golden Phoenix': 'หงส์ทอง',
  'Han River': 'สายน้ำฮั่น',
  'Jade-green robe with white plum blossoms and a gold belt, dark-brown hair in a side braid with jade beads and a gold crown, an open cream fan painted with plum blossoms (design c095_caifuren #8).':
    'ชุดคลุมสีเขียวหยกลายดอกเหมยขาวกับเข็มขัดทอง ผมน้ำตาลเข้มถักเปียข้างประดับลูกปัดหยกกับมงกุฎทอง พัดจีบสีครีมวาดลายดอกเหมย',
  'Dark green court robe with gold phoenix embroidery and a white fur collar, a tall updo with a gold phoenix crown, an ornate gold fan with a phoenix and a jade gem (design c095_caifuren #3).':
    'ชุดราชสำนักสีเขียวเข้มปักลายหงส์ทองกับปกขนสัตว์สีขาว ผมเกล้าสูงกับมงกุฎหงส์ทอง พัดทองลวดลายหงส์ประดับอัญมณีหยก',
  'Sea-green robe with wave embroidery (the Han river of Jing) and a cream sash, a low side bun with pearls and a gold crown, an open fan painted with a river landscape (design c095_caifuren #6).':
    'ชุดคลุมสีเขียวน้ำทะเลปักลายคลื่น (แม่น้ำฮั่นแห่งเกงจิ๋ว) กับผ้าคาดเอวสีครีม ผมมวยต่ำด้านข้างประดับไข่มุกกับมงกุฎทอง พัดวาดภาพทิวทัศน์สายน้ำ',
  // ---------------------------------------------------------------- voice + callouts
  'Only a scratch. I have survived worse at court.': 'แค่รอยขีดข่วน ในราชสำนักข้าเจอหนักกว่านี้มาแล้ว',
  'Darkness? The palace was darker, and I ruled it.': 'ความมืดหรือ? ในวังมืดกว่านี้ และข้าก็ครองมันได้',
  'Calm, everyone. Panic is for the foolish.': 'ใจเย็นกันไว้ ความตื่นตระหนกมีไว้สำหรับคนโง่',
  'Rise, banner, and let Jing province see it.': 'ธงเอ๋ย จงตั้งตระหง่าน ให้ทั้งเกงจิ๋วได้เห็น',
  'The flag is ours. As I planned.': 'ธงเป็นของเราแล้ว ตามที่ข้าวางแผนไว้',
  'They took our flag? I will remember their faces.': 'พวกมันยึดธงเราหรือ? ข้าจะจำหน้าพวกมันไว้',
  'Get up. I still have use for you.': 'ลุกขึ้น ข้ายังต้องใช้ท่านอยู่',
  'My lord Liu Biao... forgive me...': 'ท่านเล่าเปียว... โปรดอภัยให้ข้า...',
  'Plum blossoms fall, and so do you.': 'ดอกเหมยร่วงโรย เจ้าก็เช่นกัน',
  'I am Lady Cai of Jing province. A pleasure.': 'ข้าคือชัวฮูหยินแห่งเกงจิ๋ว ยินดีที่ได้พบ',
  // ---------------------------------------------------------------- camp chatter
  'My brother Cai Mao commands the navy. I command my brother.': 'พี่ชายข้าชัวมอคุมทัพเรือ ส่วนข้าคุมพี่ชาย',
  'A plum blossom blooms in the snow. So do I.': 'ดอกเหมยบานกลางหิมะ ข้าก็เช่นกัน',
  'A sweet smile opens more doors than a sword.': 'รอยยิ้มหวานเปิดประตูได้มากกว่าดาบ',
};
export default DICT;
