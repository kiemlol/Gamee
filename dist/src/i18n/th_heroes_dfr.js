// Thai for LADY DU ตู้ฮูหยิน (Du Furen; heroes.js HEROES.dufuren, C093, 2026-10-31): hero card, voice, camp chatter, costumes.
// Kit (abilities_dufuren.js): basic Bomb Toss + trait Blast Splash (BM job - their Thai comes from the bomber job dictionaries) /
// Flower Bomb (area STUN 2 s) / Blooming Time-Bomb (sticks to a foe, 3 s countdown, blast + STUN 3 s). Keys = the exact English strings. ข้า / เจ้า (graceful, playful court beauty).
const DICT = {
  'Lady Du': 'ตู้ฮูหยิน',
  'Rose of Two Warlords': 'กุหลาบของสองขุนศึก',
  'Mid-range / Area Stun': 'ระยะกลาง / สตันวงกว้าง',
  // ---------------------------------------------------------------- kit
  'Flower Bomb': 'ระเบิดดอกไม้',
  'Throw a glowing multi-coloured flower bomb onto the ground (up to 520 px): it bursts into flowers, 30 dmg to every foe within 130 px and STUNS them for 2 s (bosses less).':
    'ปาระเบิดดอกไม้หลากสีเรืองแสงลงพื้น (ไกลสุด 520 px) ระเบิดเป็นดอกไม้บานสะพรั่ง ศัตรูทุกตัวในรัศมี 130 px โดนดาเมจ 30 และมึนงง 2 วิ (บอสสั้นลง)',
  'FLOWER BOMB': 'ระเบิดดอกไม้!',
  'Blooming Time-Bomb': 'ระเบิดดอกไม้นับถอยหลัง',
  'Throw a flower bomb at the foe nearest the aim (600 px). It does not explode yet - it STICKS to that foe and moves with it, glowing and counting down 3-2-1 for 3 s, then explodes violently in a burst of glowing flowers: 80 dmg to every foe within 190 px and STUN 3 s (bosses less). If the foe falls first, the bomb drops there and still explodes on time.':
    'ปาระเบิดดอกไม้ใส่ศัตรูที่ใกล้จุดเล็งที่สุด (600 px) ระเบิดยังไม่ระเบิดทันที แต่จะติดตัวศัตรูและเคลื่อนที่ตามไป เรืองแสงนับถอยหลัง 3-2-1 เป็นเวลา 3 วิ แล้วระเบิดอย่างรุนแรงพร้อมดอกไม้หลากสีเรืองแสงพุ่งออกมา ศัตรูทุกตัวในรัศมี 190 px โดนดาเมจ 80 และมึนงง 3 วิ (บอสสั้นลง) ถ้าศัตรูล้มก่อน ระเบิดจะตกอยู่ตรงนั้นและยังระเบิดตามเวลา',
  'BLOOMING TIME-BOMB': 'ระเบิดดอกไม้นับถอยหลัง!',
  'STUCK!': 'ติดแล้ว!',
  'DROPPED': 'ระเบิดตกพื้น',
  'Rainbow Bouquet': 'ช่อดอกไม้สายรุ้ง',
  'Sakura Dream': 'ฝันซากุระ',
  'Twilight Orchid': 'กล้วยไม้สนธยา',
  'Rose Time-Bomb': 'กุหลาบนับถอยหลัง',
  'Peony Firework': 'พลุโบตั๋น',
  'Lotus Seal': 'ผนึกบัวแสง',
  'A little bouquet for you!': 'ช่อดอกไม้เล็กๆ ให้เจ้า!',
  'Count with me... three, two, one!': 'นับไปพร้อมข้านะ... สาม สอง หนึ่ง!',
  'Lady Du, the famous beauty whom both Guan Yu and Cao Cao wished to marry. Graceful, charming and much cleverer than she lets on - her pretty round bombs bloom like roses.':
    'ตู้ฮูหยิน หญิงงามเลื่องชื่อที่ทั้งกวนอูและโจโฉต่างหมายปอง สง่างาม มีเสน่ห์ และฉลาดกว่าที่นางแสดงออกมามากนัก ลูกระเบิดกลมสวยของนางเบ่งบานดั่งดอกกุหลาบ',
  // ---------------------------------------------------------------- costumes (data/skins.js SKINS.dufuren)
  'White Rose Lady': 'นางกุหลาบขาว',
  'Golden Rose Shawl': 'ผ้าคลุมกุหลาบทอง',
  'Lilac robe with silver-white rose embroidery and crimson lining, a white fur stole, black hair in a high bun with white roses and a pearl chain; a pearl-white bomb with silver roses (design c093 #5).':
    'ชุดคลุมสีม่วงอ่อนปักลายกุหลาบสีเงินขาว ซับในสีแดงเข้ม ผ้าคลุมไหล่ขนสัตว์สีขาว ผมดำมวยสูงประดับกุหลาบขาวและสายมุก ลูกระเบิดสีขาวมุกลายกุหลาบเงิน',
  'Purple-and-gold layered robe with gold rose patterns, a fur-trimmed shawl, long black hair with red roses, gold pins and tassels; a black bomb wrapped in a gold rose vine (design c093 #9).':
    'ชุดคลุมซ้อนชั้นสีม่วงทองลายกุหลาบทอง ผ้าคลุมไหล่ขลิบขนสัตว์ ผมดำยาวประดับกุหลาบแดง ปิ่นทองและพู่ ลูกระเบิดสีดำพันด้วยเถากุหลาบทอง',
  // ---------------------------------------------------------------- voice + callouts
  'My robe is torn... how rude.': 'ชุดของข้าขาดเสียแล้ว... ช่างไร้มารยาทนัก',
  'Darkness does not suit a lady. Let us light it up.': 'ความมืดไม่เหมาะกับสตรีหรอก มาจุดให้สว่างกันเถิด',
  'Smile, everyone. Fear wrinkles the face.': 'ยิ้มเข้าไว้ทุกคน ความกลัวทำให้หน้าเหี่ยวนะ',
  'Rise, banner - bloom like a rose.': 'ธงเอ๋ย จงตั้งขึ้น เบ่งบานดั่งดอกกุหลาบ',
  'The flag is ours. How lovely.': 'ธงเป็นของเราแล้ว ช่างงดงามนัก',
  'They took our flag? I shall send them a present.': 'พวกมันเอาธงเราไปหรือ? ข้าจะส่งของขวัญไปให้สักหน่อย',
  'Up you get. A lady never leaves anyone behind.': 'ลุกขึ้นเถิด สตรีผู้ดีไม่เคยทิ้งใครไว้ข้างหลัง',
  'Even roses... wilt...': 'แม้แต่กุหลาบ... ก็ยังร่วงโรย...',
  'A rose for you.': 'กุหลาบดอกนี้ให้เจ้า',
  'I am Lady Du. Do stand a little further back.': 'ข้าคือตู้ฮูหยิน ถอยออกไปอีกสักนิดเถิด',
  // ---------------------------------------------------------------- camp chatter
  'Guan Yu asked for me. Cao Cao took me. Nobody asked what I wanted.': 'กวนอูขอข้า โจโฉรับข้าไป ไม่มีใครถามเลยว่าข้าต้องการอะไร',
  'Every bomb I make has a rose on it. A lady has standards.': 'ระเบิดทุกลูกที่ข้าทำต้องมีดอกกุหลาบ สตรีย่อมมีมาตรฐาน',
  'They call me a beauty. They forget I can also count fuses.': 'ใคร ๆ เรียกข้าว่าหญิงงาม แต่ลืมไปว่าข้านับชนวนระเบิดเป็นด้วย',
};
export default DICT;
