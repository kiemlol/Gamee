// Thai for XIAO QIAO เสียวเกี้ยว (heroes.js HEROES.xiaoqiao, C047, 2026-10-31): hero card, voice, camp chatter, costumes.
// Kit (abilities_xiaoqiao.js): Spark Petal / Fire Tornado (3 tornadoes, BURN + SHOCK Lv3) / Heaven Fire Beam, trait Little Spark; looks a/b/c.
// Keys = the exact English strings. ข้า / ท่าน (bright, playful young lady of Wu).
const DICT = {
  'Xiao Qiao': 'เสียวเกี้ยว',
  'Crystal Blossom of Wu': 'บุปผาคริสตัลแห่งง่อ',
  'The younger of the two Qiao sisters of Wu and wife of the brilliant Zhou Yu. Bright, playful and brave, she fights with magic through her crystal sceptre.':
    'น้องสาวคนเล็กแห่งสองพี่น้องตระกูลเกี้ยวแห่งง่อ ภรรยาของจิวยี่ผู้ปราดเปรื่อง ร่าเริง ขี้เล่น และกล้าหาญ นางต่อสู้ด้วยเวทมนตร์ผ่านคทาคริสตัลของนาง',
  'Ranged Magic / Burn + Shock': 'เวทระยะไกล / เผาไหม้ + ชา',
  // ---------------------------------------------------------------- kit (abilities_xiaoqiao.js)
  'Little Spark': 'ประกายไฟน้อย',
  'Her Spark Petals and Fire Tornadoes deal 15% more damage to BURNING or SHOCKED foes.': 'กลีบประกายไฟและพายุทอร์นาโดไฟของนางทำดาเมจแรงขึ้น 15% ใส่ศัตรูที่ติดเผาไหม้หรือติดชา',
  'Spark Petal': 'กลีบประกายไฟ',
  'A small glowing fire spark from her sceptre (760 px): 12 magic dmg.': 'ประกายไฟเรืองแสงเล็กๆ จากคทา (760 px): ดาเมจเวท 12',
  'Fire Tornado': 'พายุทอร์นาโดไฟ',
  'Releases 3 spinning fire tornadoes that travel forward 680 px in a fan. Every foe a tornado touches takes 26 magic dmg and gets BURN and SHOCK Lv3 (and is slowed 25% for 3 s).':
    'ปล่อยพายุทอร์นาโดไฟหมุนวน 3 ลูก พุ่งไปข้างหน้าเป็นรูปพัด 680 px ศัตรูที่โดนทอร์นาโดได้รับดาเมจเวท 26 ติดเผาไหม้และชาเลเวล 3 (และช้าลง 25% นาน 3 วิ)',
  'FIRE TORNADO': 'พายุทอร์นาโดไฟ',
  'Heaven Fire Beam': 'ลำแสงอัคคีสวรรค์',
  'Gathers a glowing aura, then fires a fierce lightning + fire beam at the target (760 px) for 1.5 s: it hits 10 times (12 magic dmg each), then a 60 magic dmg blast. Foes standing on the beam line take 35% of every hit.':
    'รวมพลังออร่าเรืองแสง แล้วยิงลำแสงสายฟ้าผสมไฟอันดุดันใส่เป้าหมาย (760 px) นาน 1.5 วิ: โดน 10 ครั้ง (ดาเมจเวท 12 ต่อครั้ง) แล้วระเบิดปิดท้ายดาเมจเวท 60 ศัตรูที่ยืนขวางแนวลำแสงโดน 35% ทุกครั้ง',
  'HEAVEN FIRE BEAM': 'ลำแสงอัคคีสวรรค์',
  'NO TARGET': 'ไม่มีเป้าหมาย',
  'Crimson Blaze': 'เพลิงแดงฉาน',
  'Violet Storm': 'พายุม่วง',
  'Golden Sun': 'สุริยาทอง',
  'Twin Serpent': 'มังกรคู่',
  'Phoenix Lance': 'หอกหงส์เพลิง',
  'Thunder Rail': 'รางสายฟ้า',
  // ---------------------------------------------------------------- costumes (data/skins.js SKINS.xiaoqiao)
  'Twin Ribbon Crystal': 'คริสตัลริบบิ้นคู่',
  'Heart Crystal': 'คริสตัลหัวใจ',
  'Red robe with gold cloud patterns and a magenta shawl, two high pigtails with red ribbons and a small gold crown, a short gold sceptre with a rose-pink crystal (design c047_xiaoqiao #2).':
    'ชุดคลุมแดงลายเมฆทองกับผ้าคลุมไหล่สีบานเย็น ผมแกละสูงสองข้างผูกริบบิ้นแดงกับมงกุฎทองเล็ก คทาสั้นสีทองประดับคริสตัลชมพูกุหลาบ',
  'Red-gold robe with purple flower trim and gold shoulder plates, a high braided ponytail with gold rings, a short gold sceptre with a heart-cut pink crystal (design c047_xiaoqiao #7).':
    'ชุดคลุมแดงทองขลิบลายดอกไม้สีม่วงกับเกราะไหล่ทอง ผมหางม้าถักเปียสูงร้อยห่วงทอง คทาสั้นสีทองประดับคริสตัลชมพูทรงหัวใจ',
  // ---------------------------------------------------------------- voice + callouts
  'Ouch! That one stung a little.': 'โอ๊ย! อันนั้นแสบนิดหน่อยนะ',
  'Big sister would not run. Neither will I.': 'พี่สาวไม่เคยหนี ข้าก็จะไม่หนีเหมือนกัน',
  'Zhou Yu, watch me - I can do this!': 'จิวยี่ ดูข้านะ ข้าทำได้!',
  'Crystal, shine for our banner!': 'คริสตัลเอ๋ย จงส่องประกายให้ธงของเรา!',
  'The flag is ours! Did you see that?': 'ธงเป็นของเราแล้ว! ท่านเห็นไหม?',
  'Hey! Give that back!': 'เฮ้! เอาคืนมานะ!',
  'Up you get! No napping in battle.': 'ลุกขึ้นเร็ว! ห้ามงีบกลางสนามรบนะ',
  'Big sister... I tried...': 'พี่สาว... ข้าพยายามแล้ว...',
  'Sparkle and spin!': 'วิบวับแล้วก็หมุนติ้ว!',
  'Heaven Fire Beam! Ta-daaa!': 'ลำแสงอัคคีสวรรค์! ทาด๊าาา!',
  'Ta-da!': 'ทาด๊า!',
  'Xiao Qiao of Wu! Nice to meet you!': 'ข้าคือเสียวเกี้ยวแห่งง่อ! ยินดีที่ได้รู้จัก!',
  // ---------------------------------------------------------------- camp chatter
  'Big sister Da Qiao braids my hair every morning. I braid her ribbons back.': 'พี่ใหญ่ไต้เกี้ยวถักผมให้ข้าทุกเช้า ข้าก็ผูกริบบิ้นคืนให้นาง',
  'Zhou Yu plays the zither. I play with crystals. Ours is louder.': 'จิวยี่ดีดพิณ ข้าเล่นกับคริสตัล ของข้าเสียงดังกว่า',
  'This crystal glows brighter when I laugh. So I laugh a lot!': 'คริสตัลนี้ส่องสว่างขึ้นเวลาข้าหัวเราะ ข้าก็เลยหัวเราะบ่อยๆ!',
};
export default DICT;
// floating status label on a Fire Tornado hit (abilities_xiaoqiao.js)
export const rules = [
  [/^BURN Lv(\d+) \+ SHOCK Lv(\d+)$/, 'เผาไหม้ Lv$1 + ชา Lv$2'],
];
