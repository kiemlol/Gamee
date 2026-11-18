// Thai for the camp Blacksmith Bruno (src/scenes/hub_smith.js speech bubbles, src/scenes/forge.js result lines).
// UI labels of the forge screen stay English on purpose (user rule); only spoken lines are translated here.
const DICT = {
  // ---------------------------------------------------------------- greetings / idle chatter
  'Welcome to my forge! Need something sharper?': 'ยินดีต้อนรับสู่โรงตีเหล็กของข้า! อยากได้อาวุธที่คมขึ้นไหม?',
  'Bruno the blacksmith, at your service!': 'บรูโน่ช่างตีเหล็ก พร้อมรับใช้!',
  'Hammer, anvil and a warm fire. What else does a smith need?': 'ค้อน ทั่ง และไฟอุ่นๆ ช่างตีเหล็กจะต้องการอะไรอีกล่ะ?',
  'Bring me ore and I will make your gear shine!': 'เอาแร่มาให้ข้า แล้วข้าจะทำให้อุปกรณ์ของเจ้าเปล่งประกาย!',
  'Emberstone for weapons, Elustone for armor. Easy to remember!': 'เอมเบอร์สโตนสำหรับอาวุธ อีลูสโตนสำหรับชุดเกราะ จำง่ายใช่ไหมล่ะ!',
  'Up to +4 is safe. After that... bring an Anti-Break Scroll.': 'ตีบวกถึง +4 ปลอดภัย หลังจากนั้น... พกสกรอลกันแตกมาด้วยนะ',
  'A little Sun Ore and your gear gets brand new powers.': 'แร่ตะวันนิดหน่อย อุปกรณ์ของเจ้าก็จะได้พลังใหม่เอี่ยม',
  'Three old pieces in the fire, one new piece out. That is Fusion!': 'ของเก่าสามชิ้นลงเตา ของใหม่หนึ่งชิ้นออกมา นั่นแหละการหลอมรวม!',
  'Got too much iron ore? I trade it for Sun Ore.': 'มีแร่เหล็กเยอะเกินไปเหรอ? ข้าแลกเป็นแร่ตะวันให้ได้นะ',
  'Clang! Clang! Ah, the music of the forge.': 'เคร้ง! เคร้ง! อา... เสียงดนตรีแห่งโรงตีเหล็ก',
  'Bosses sometimes drop scrolls. Bring them to me!': 'บอสบางตัวทำสกรอลหล่น เอามาให้ข้าด้วยนะ!',
  // ---------------------------------------------------------------- forge upgrade ores (data/items.js)
  'Emberstone': 'เอมเบอร์สโตน',
  'Elustone': 'อีลูสโตน',
  'A deep-blue crystal with a spark of forge fire inside. The blacksmith uses 1 per WEAPON upgrade attempt.': 'คริสตัลสีน้ำเงินเข้มที่มีประกายไฟจากเตาหลอมซ่อนอยู่ข้างใน ช่างตีเหล็กใช้ 1 ก้อนต่อการตีบวกอาวุธ 1 ครั้ง',
  'A sea-green guardian crystal that hardens whatever it touches. The blacksmith uses 1 per ARMOR / CLOAK / RING / ACCESSORY / GEM upgrade attempt.': 'คริสตัลผู้พิทักษ์สีเขียวน้ำทะเล แตะอะไรก็แข็งแกร่งขึ้น ช่างตีเหล็กใช้ 1 ก้อนต่อการตีบวกเกราะ / ผ้าคลุม / แหวน / เครื่องประดับ / อัญมณี 1 ครั้ง',
  // ---------------------------------------------------------------- forge results
  'Ha! A perfect strike!': 'ฮ่า! ตีได้สมบูรณ์แบบ!',
  'Look at it shine!': 'ดูสิ เปล่งประกายเชียว!',
  'That is my best work yet!': 'นี่คือผลงานที่ดีที่สุดของข้าเลย!',
  'Phew! The scroll saved it. Try again?': 'เฮ้อ! สกรอลช่วยไว้ได้ ลองอีกครั้งไหม?',
  'Close one! Your gear is safe.': 'เฉียดฉิว! อุปกรณ์ของเจ้าปลอดภัย',
  'Oh no... it broke. I am so sorry!': 'โอ๊ะ ไม่นะ... มันแตกแล้ว ข้าขอโทษจริงๆ!',
  'Crack! The metal was not ready...': 'แคร็ก! โลหะยังไม่พร้อม...',
  'New powers sealed in!': 'ผนึกพลังใหม่เรียบร้อย!',
  'The runes are glowing!': 'อักษรรูนกำลังเรืองแสง!',
  'Out of the fire comes something new!': 'จากกองไฟ ได้ของชิ้นใหม่ออกมาแล้ว!',
  'Three became one!': 'สามรวมเป็นหนึ่ง!',
  'A fair trade!': 'แลกเปลี่ยนกันอย่างยุติธรรม!',
  'Here you go, fresh from the forge!': 'นี่จ้ะ สดใหม่จากเตาเลย!',
  'You need the right ore first!': 'ต้องมีแร่ที่ถูกต้องก่อนนะ!',
  'Pick something to work on first.': 'เลือกของที่จะให้ข้าทำก่อนสิ',
  // ---------------------------------------------------------------- Bond gifts (scenes/forge.js)
  'Now THAT is proper heavy steel! I love it!': 'นี่สิเหล็กหนักของแท้! ข้าชอบมาก!',
  'A real smith weapon! You know me too well.': 'อาวุธของช่างตีเหล็กตัวจริง! เจ้ารู้ใจข้าจริงๆ',
  'Heavy and honest. My favourite kind of gift!': 'หนักแน่นและซื่อตรง ของขวัญแบบที่ข้าชอบที่สุด!',
  'Thank you, friend! I will put it to good use.': 'ขอบใจนะสหาย! ข้าจะใช้มันให้คุ้มค่า',
  'A kind gift! The forge will remember it.': 'ของขวัญแสนดี! เตาหลอมจะจดจำมันไว้',
  'Oh, for me? You are too generous!': 'โอ้ ให้ข้าเหรอ? เจ้าใจดีเกินไปแล้ว!',
  'We make a good team, you and I!': 'เจ้ากับข้าเป็นทีมที่ดีจริงๆ!',
  'For you, my forge burns a little hotter!': 'เพื่อเจ้า เตาของข้าจะร้อนแรงขึ้นอีกนิด!',
  'Friends get my best work. Always.': 'เพื่อนจะได้ผลงานที่ดีที่สุดของข้าเสมอ',
};
export default DICT;
