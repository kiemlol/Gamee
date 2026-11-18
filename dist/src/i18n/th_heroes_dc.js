// Thai for DIAO CHAN เตียวเสี้ยน (heroes.js HEROES.diaochan, C050, 2026-10-31): hero card, kit (abilities_diaochan.js), looks, voice, camp
// chatter, costumes (main look = Moon Feather #3, costume Peony Dancer = #1). Keys = the exact English strings. ข้า / ท่าน (graceful, clever court dancer).
const DICT = {
  // ---------------------------------------------------------------- kit (abilities_diaochan.js)
  'Ranged Magic / Group Healer / Defence Blessing': 'เวทระยะไกล / ฮีลหมู่ / พรเพิ่มพลังป้องกัน',
  'Moonlit Grace': 'พระจันทร์เมตตา',
  'Her heals restore 20% more to allies below 40% HP.': 'การฮีลของนางฟื้นพลังเพิ่มอีก 20% ให้เพื่อนที่ HP ต่ำกว่า 40%',
  'Petal Note': 'โน้ตกลีบดอก',
  'A small glowing blossom orb from her feather fan (760 px): 12 magic dmg.': 'ลูกแก้วดอกไม้เรืองแสงเล็กๆ จากพัดขนนก (760 px): ดาเมจเวท 12',
  'Blossom Grace': 'บุปผาเยียวยา',
  'Glowing flowers bloom on the ground at the aim (650 px, r 170) for 4 s: every ally inside heals 20 + 2 x INT HP at once, then 4 + 0.5 x INT HP every 1 s while standing in the flowers. Tap or aim at nobody hurt = the spot with the most hurt allies.':
    'ดอกไม้เรืองแสงบานบนพื้นตรงจุดเล็ง (650 px, รัศมี 170) นาน 4 วิ: เพื่อนทุกคนในวงฟื้น HP 20 + 2 x INT ทันที แล้วฟื้นอีก 4 + 0.5 x INT ทุก 1 วิ ขณะยืนอยู่ในดงดอกไม้ กดเฉยๆ หรือเล็งจุดที่ไม่มีใครบาดเจ็บ = ลงตรงจุดที่มีเพื่อนบาดเจ็บมากที่สุด',
  'Hundred-Flower Blessing': 'พรร้อยบุปผา',
  'Glowing flowers bloom over EVERY ally on the map: each heals 30 + 2 x INT HP and takes 15% less damage (physical and magic) for 10 s.':
    'ดอกไม้เรืองแสงบานคลุมตัวเพื่อน "ทุกคน" ทั่วทั้งแผนที่: แต่ละคนฟื้น HP 30 + 2 x INT และลดดาเมจที่ได้รับ 15% (ทั้งกายภาพและเวท) นาน 10 วิ',
  'BLOSSOM GRACE': 'บุปผาเยียวยา',
  'HUNDRED-FLOWER BLESSING': 'พรร้อยบุปผา',
  'DMG -15%': 'ลดดาเมจที่ได้รับ 15%',
  'Bloom, and be well.': 'จงเบ่งบาน และหายดีเถิด',
  'A hundred flowers - for every one of you!': 'ร้อยบุปผา เพื่อทุกคนของข้า!',
  // looks: skill colour themes / ult designs
  'Sakura Pink': 'ซากุระชมพู',
  'Moon Lotus': 'บัวจันทรา',
  'Golden Peony': 'โบตั๋นทอง',
  'Sakura Storm': 'พายุซากุระ',
  'Moon Lotus Throne': 'บัลลังก์บัวจันทรา',
  'Golden Peony Vines': 'เถาโบตั๋นทอง',
  'Diao Chan': 'เตียวเสี้ยน',
  'Dancer of the Chain Plan': 'นางรำแห่งแผนห่วงโซ่',
  'The most beautiful dancer of her age, whose chain plan turned Lu Bu against Dong Zhuo. Graceful, clever and charming, she fights with dance magic through her silk fan.':
    'นางรำผู้งดงามที่สุดแห่งยุค ผู้ใช้แผนห่วงโซ่ยุให้ลิโป้แตกหักกับตั๋งโต๊ะ สง่างาม เฉลียวฉลาด และมีเสน่ห์ นางต่อสู้ด้วยเวทร่ายรำผ่านพัดไหมของนาง',
  // ---------------------------------------------------------------- costumes (data/skins.js SKINS.diaochan)
  'Peony Dancer': 'นางรำโบตั๋น',
  'Moon Feather': 'ขนนกจันทรา',
  'Silver Lotus': 'บัวเงิน',
  'Star-Moon Dancer': 'นางรำดาราจันทรา',
  'Pink-and-white dancer robe with gold peony patterns and long ribbon sleeves, a red sash, a pink peony in her half-up hair, an open pink silk fan with gold ribs (design c050_diaochan #1).':
    'ชุดนางรำสีชมพูขาวลายโบตั๋นทอง แขนเสื้อยาวพลิ้วด้วยริบบิ้น ผ้าคาดเอวแดง ดอกโบตั๋นชมพูบนผมครึ่งมวย พัดไหมสีชมพูซี่ทอง',
  'Lilac robe with silver crescent-moon embroidery and a white ribbon shawl, a crescent-moon hairpin, a round white feather fan with a gold handle (design c050_diaochan #3).':
    'ชุดคลุมสีม่วงอ่อนปักลายจันทร์เสี้ยวสีเงินกับผ้าคลุมไหล่ริบบิ้นขาว ปิ่นจันทร์เสี้ยว พัดขนนกขาวทรงกลมด้ามทอง',
  'White-and-lilac dancer robe with silver lotus patterns and floating ribbons, a white lotus in her hair, a long silver staff with a lotus-crystal head (design c050_diaochan #7).':
    'ชุดนางรำสีขาวม่วงอ่อนลายบัวเงินกับริบบิ้นพลิ้วไหว ดอกบัวขาวบนผม ไม้เท้ายาวสีเงินหัวคริสตัลรูปดอกบัว',
  'Lavender-and-gold robe with star embroidery and a purple ribbon cape, a gold star crown, a long gold staff with a star-and-moon crystal head (design c050_diaochan #10).':
    'ชุดคลุมสีลาเวนเดอร์ทองปักลายดาวกับผ้าคลุมริบบิ้นม่วง มงกุฎดาวทอง ไม้เท้ายาวสีทองหัวคริสตัลดาวและจันทร์',
  // ---------------------------------------------------------------- voice + callouts
  'A torn sleeve... the dance goes on.': 'แขนเสื้อขาด... แต่การร่ายรำยังดำเนินต่อไป',
  'I have danced before tyrants. The dark does not frighten me.': 'ข้าเคยร่ายรำต่อหน้าทรราชมาแล้ว ความมืดไม่ทำให้ข้ากลัวหรอก',
  'Breathe... and step with the music.': 'หายใจ... แล้วก้าวไปตามเสียงดนตรี',
  'Rise, banner, like a ribbon in the wind.': 'จงตั้งตระหง่าน ธงเอ๋ย ดั่งริบบิ้นต้องลม',
  'The flag is ours. A lovely finish.': 'ธงเป็นของเราแล้ว ปิดท้ายได้งดงามนัก',
  'They took our flag? How very rude.': 'พวกมันชิงธงเราไปหรือ? ช่างเสียมารยาทเสียจริง',
  'Rise. The dance is not over.': 'ลุกขึ้นเถิด การร่ายรำยังไม่จบ',
  'The music... stops...': 'เสียงดนตรี... หยุดลงแล้ว...',
  'The last step.': 'ก้าวสุดท้าย',
  'Diao Chan. Shall we dance?': 'ข้าคือเตียวเสี้ยน ร่ายรำด้วยกันไหม?',
  // ---------------------------------------------------------------- camp chatter
  'One dance, two warlords, one broken alliance. I call that a good evening.': 'รำหนึ่งเพลง ขุนศึกสองคน พันธมิตรแตกหนึ่งครั้ง ข้าเรียกว่าค่ำคืนที่ดี',
  'A fan hides a smile - or a plan.': 'พัดหนึ่งเล่มซ่อนรอยยิ้ม หรือไม่ก็ซ่อนแผนการ',
  'Lu Bu is strong. Dong Zhuo was greedy. I was simply patient.': 'ลิโป้แข็งแกร่ง ตั๋งโต๊ะละโมบ ส่วนข้าแค่อดทนรอ',
};
export default DICT;
