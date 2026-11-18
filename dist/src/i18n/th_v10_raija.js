// Thai for V10 Raija (heroes.js HEROES.raija): voice, ability callouts, hero card text, camp chatter
// (scenes/hub_npc.js LINES.raija), banter pools + duo scripts (game/banter.js). Raija = ไรยา (cheerful little thunder
// princess: ฉัน / นาย; Zhuge Liang = ขงเบ้ง, Brynn = บริน). Hero names in UI stay in Latin script.
const DICT = {
  // ---------------------------------------------------------------- voice + hero card (heroes.js HEROES.raija)
  'Ouch! Even princesses need a healer sometimes!': 'โอ๊ย! เจ้าหญิงก็ต้องการหมอบ้างเหมือนกันนะ!',
  'So dark... I will light it up myself.': 'มืดจัง... ฉันจะทำให้สว่างเอง',
  'I cannot see! Stay close to my orb!': 'มองไม่เห็นเลย! อยู่ใกล้ลูกแก้วของฉันไว้!',
  'Rise, banner! By royal command!': 'ขึ้นไปเลยธง! ตามพระบัญชา!',
  'The flag is ours! The crown approves.': 'ธงเป็นของเราแล้ว! มงกุฎเห็นชอบ',
  'They took our flag? How rude!': 'พวกมันชิงธงเราไปเหรอ? เสียมารยาทจริง!',
  'Up you get! That is a royal order!': 'ลุกขึ้นเดี๋ยวนี้! นี่คือคำสั่งของเจ้าหญิง!',
  'The storm... went quiet...': 'พายุ... เงียบลงแล้ว...',
  'Raija, the Thunder Princess. Do not worry, I only strike monsters.': 'ไรยา เจ้าหญิงสายฟ้า ไม่ต้องกังวลนะ ฉันผ่าแค่มอนสเตอร์เท่านั้น',
  'Lightning, strike!': 'สายฟ้า ฟาดลงมา!',
  'Storm, gather! Circle of thunder!': 'พายุ จงรวมตัว! วงล้อมสายฟ้า!',
  'Thunder Princess': 'เจ้าหญิงสายฟ้า',
  'Ranged Magic / Burst': 'เวทระยะไกล / ดาเมจระเบิด',
  'A small princess of the storm with a chestnut side-bun, a cream cap with a gold crown circlet and a staff topped by a golden orb. When she points it at the sky, the sky answers with lightning.': 'เจ้าหญิงตัวน้อยแห่งพายุ ผมสีเกาลัดเกล้ามวยข้าง สวมหมวกสีครีมคาดมงกุฎทองเล็ก ๆ และถือไม้เท้าที่มีลูกแก้วทองอยู่ปลาย เมื่อเธอชี้มันขึ้นฟ้า ท้องฟ้าก็ตอบรับด้วยสายฟ้า',
  'Static Charge': 'ประจุสถิต',
  'Every 4th Orb Spark chains to another foe within 220 px for 60% damage.': 'ประกายลูกแก้วทุกนัดที่ 4 จะกระโดดไปโดนศัตรูอีกตัวในระยะ 220 px ด้วยดาเมจ 60%',
  'Orb Spark': 'ประกายลูกแก้ว',
  'A small yellow-white spark from her golden orb (760 px): 12 dmg.': 'ประกายไฟสีเหลืองขาวเล็ก ๆ จากลูกแก้วทอง (760 px): ดาเมจ 12',
  'Lightning Strike': 'สายฟ้าฟาด',
  '5 bolts hit the foe nearest the aim, 0.13 s apart: 15 dmg each (+ foes right beside it). Shows the total.': 'สายฟ้า 5 สายฟาดศัตรูที่ใกล้จุดเล็งที่สุด ห่างกัน 0.13 วิ.: ดาเมจ 15 ต่อสาย (+ ตัวที่อยู่ติดกัน) พร้อมแสดงดาเมจรวม',
  'Storm Circle': 'วงพายุสายฟ้า',
  'A storm circle (r 240) opens at the aim point. For 2.5 s lightning rains inside: every foe in it takes 10 dmg every 0.25 s. The ground glows.': 'วงพายุ (r 240) เปิดขึ้นที่จุดเล็ง สายฟ้าโปรยลงในวงนาน 2.5 วิ.: ศัตรูทุกตัวในวงโดนดาเมจ 10 ทุก 0.25 วิ. พื้นในวงเรืองแสง',
  'STORM CIRCLE!': 'วงพายุสายฟ้า!',
  // ---------------------------------------------------------------- camp chatter (scenes/hub_npc.js LINES.raija)
  'My crown is very small. My lightning is not.': 'มงกุฎของฉันเล็กนิดเดียว แต่สายฟ้าของฉันไม่เล็กเลย',
  'I practise on the clouds. The clouds have stopped complaining.': 'ฉันฝึกกับก้อนเมฆ ตอนนี้ก้อนเมฆเลิกบ่นแล้ว',
  'A princess should be polite. So I always say please before the thunder.': 'เจ้าหญิงต้องมีมารยาท ฉันเลยพูดว่าได้โปรดทุกครั้งก่อนฟ้าผ่า',
  'My hair is in a bun so it does not stand up when I cast. It still does a little.': 'ฉันเกล้าผมไว้จะได้ไม่ชี้ฟูเวลาร่ายเวท แต่ก็ยังฟูนิดหน่อยอยู่ดี',
  'The golden orb on my staff was a gift from the sky. Literally. It fell on my head.': 'ลูกแก้วทองบนไม้เท้าเป็นของขวัญจากฟ้า จริง ๆ นะ มันหล่นใส่หัวฉัน',
  'Five bolts in a row is my record. I am aiming for six.': 'สายฟ้าห้าครั้งติดคือสถิติของฉัน ฉันกำลังเล็งไว้ที่หกครั้ง',
  'Thunderstorms are just the sky clapping for me.': 'พายุฝนฟ้าคะนองก็แค่ท้องฟ้าปรบมือให้ฉันเท่านั้นเอง',
  'Do not touch my staff right after a fight. Trust me.': 'อย่าจับไม้เท้าฉันหลังสู้เสร็จใหม่ ๆ นะ เชื่อฉันเถอะ',
  // ---------------------------------------------------------------- banter pools (game/banter.js)
  'The air smells like rain. My favourite.': 'อากาศมีกลิ่นฝน กลิ่นที่ฉันชอบที่สุด',
  'My orb is humming. Something is close.': 'ลูกแก้วของฉันส่งเสียงหึ่ง ๆ มีอะไรอยู่ใกล้ ๆ แน่',
  'Bow before the crown! ...Or get zapped.': 'คำนับต่อมงกุฎซะ! ...ไม่งั้นก็โดนช็อต',
  'You call that a roar? Listen to my thunder!': 'นั่นเรียกว่าคำรามเหรอ? ฟังเสียงฟ้าร้องของฉันซะ!',
  'Zap!': 'ช็อต!',
  'Struck down!': 'โดนฟ้าผ่าล้มไปแล้ว!',
  'Splendid! The crown is impressed!': 'ยอดเยี่ยม! มงกุฎประทับใจมาก!',
  'That was electric!': 'นั่นมันสุดยอดเหมือนไฟฟ้าช็อตเลย!',
  'Hold on! Lightning is on its way!': 'อดทนไว้! สายฟ้ากำลังไป!',
  'Stay behind my orb!': 'อยู่หลังลูกแก้วของฉันไว้!',
  'Thank you! You shall be knighted. Later.': 'ขอบคุณนะ! ฉันจะแต่งตั้งนายเป็นอัศวิน เดี๋ยวก่อนนะ',
  'You saved a princess! That is very heroic.': 'นายช่วยเจ้าหญิงไว้! กล้าหาญมากเลยนะ',
  'A big one! A big storm for it, then.': 'ตัวใหญ่! งั้นก็ต้องพายุใหญ่หน่อย',
  'Even giants fear thunder.': 'ยักษ์ก็ยังกลัวฟ้าร้อง',
  'Afraid? The storm is on our side.': 'กลัวเหรอ? พายุอยู่ข้างเรานะ',
  'Stay close. I will light the way.': 'อยู่ใกล้ ๆ ไว้ ฉันจะส่องทางให้เอง',
  'The flag stands! By royal decree!': 'ธงตั้งอยู่แล้ว! ตามพระราชโองการ!',
  'I will guard it with thunder!': 'ฉันจะเฝ้ามันด้วยสายฟ้า!',
  'All clear! The storm rests.': 'เคลียร์หมดแล้ว! พายุได้พักแล้ว',
  'A royal victory!': 'ชัยชนะของราชวงศ์!',
  // duo scripts
  'Sir Zhuge, you call the east wind. I call the lightning. Shall we make a storm together?': 'ท่านขงเบ้ง ท่านเรียกลมตะวันออก ฉันเรียกสายฟ้า มาสร้างพายุด้วยกันไหม?',
  'A fine plan, little princess. But please do not hit my fan.': 'แผนดีนัก เจ้าหญิงน้อย แต่ได้โปรดอย่าผ่าโดนพัดของข้า',
  'No promises!': 'ไม่สัญญานะ!',
  'Princess Raija! Do you need a squire?': 'เจ้าหญิงไรยา! ต้องการอัศวินฝึกหัดไหมคะ?',
  'A squire? Yes! Can you carry my umbrella? It is for the thunder.': 'อัศวินฝึกหัดเหรอ? ต้องการสิ! ถือร่มให้ฉันได้ไหม? เอาไว้กันฟ้าร้อง',
  'Squire Brynn, umbrella duty! Yes, Princess!': 'อัศวินฝึกหัดบริน ประจำหน้าที่ถือร่ม! รับทราบค่ะเจ้าหญิง!',
};

// ---------------------------------------------------------------- camp chatter with the adventurer's name
const NAMED = {
  '{name}! The Thunder Princess welcomes you back!': '{name}! เจ้าหญิงสายฟ้ายินดีต้อนรับกลับ!',
  'Welcome home, {name}. I kept the storm away for you.': 'ยินดีต้อนรับกลับบ้าน {name} ฉันกันพายุไว้ให้แล้วนะ',
  '{name}! Come watch me zap a cloud!': '{name}! มาดูฉันช็อตก้อนเมฆสิ!',
  'Ah, {name}. My orb lit up when you arrived.': 'อา {name} ลูกแก้วของฉันสว่างขึ้นตอนนายมาถึง',
  'A thunderous victory, {name}!': 'ชัยชนะดังกึกก้องเลย {name}!',
  'Even storms pass, {name}. Next time we win.': 'พายุก็ยังผ่านไป {name} คราวหน้าเราชนะแน่',
};
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const who = (n) => (n === 'friend' ? 'เพื่อน' : n);
export const rules = Object.keys(NAMED).map((en) => [
  new RegExp('^' + esc(en).replace('\\{name\\}', '(.{1,40}?)') + '$'),
  (m) => NAMED[en].replace('{name}', () => who(m[1])),
]);
export default Object.assign(DICT, NAMED);
