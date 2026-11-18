// Thai for V10 Brynn (heroes.js HEROES.brynn): voice, ability callouts, hero card text, float labels, camp chatter
// (scenes/hub_npc.js LINES.brynn), banter pools + duo scripts (game/banter.js). Brynn = บริน (cheerful girl squire: ฉัน / นาย,
// polite ค่ะ to lords). Hero names in UI stay in Latin script; in speech the Thai names are used (Bram = แบรม).
const DICT = {
  // ---------------------------------------------------------------- voice + hero card (heroes.js HEROES.brynn)
  'Ow... that one stung. I am still standing, though!': 'โอ๊ย... เจ็บเหมือนกันนะ แต่ฉันยังยืนอยู่!',
  'It is so dark... Keep your sword up, Brynn. Keep it up.': 'มืดจัง... ยกดาบไว้นะบริน ยกไว้',
  'I cannot see a thing! Everyone, stay close to me!': 'มองไม่เห็นอะไรเลย! ทุกคน อยู่ใกล้ ๆ ฉันไว้!',
  'Up you go, banner! Stand straight, like on parade!': 'ขึ้นไปเลยธง! ยืนตรงเหมือนตอนเดินสวนสนาม!',
  'The flag is ours! Squad, well done!': 'ธงเป็นของเราแล้ว! ทุกคนเก่งมาก!',
  'They took our flag?! Not on my watch!': 'พวกมันชิงธงเราไปเหรอ?! ไม่มีทางตอนที่ฉันเฝ้าอยู่หรอก!',
  'Up, up! Squires never leave anyone behind!': 'ลุกขึ้น ลุกขึ้น! อัศวินฝึกหัดไม่ทิ้งใครไว้ข้างหลัง!',
  'Sorry... I tripped... on my own braid...': 'ขอโทษ... ฉันสะดุด... ผมเปียตัวเอง...',
  'Brynn, squire of the Feather Guard, reporting for duty!': 'บริน อัศวินฝึกหัดแห่งกองรักษาการณ์ขนนก พร้อมปฏิบัติหน้าที่!',
  'Lunge! Bash!': 'พุ่ง! กระแทก!',
  'Rally to me! Swords up!': 'มารวมกันที่ฉัน! ยกดาบขึ้น!',
  'Feather Squire': 'อัศวินฝึกหัดขนนก',
  'Melee / Frontline Support': 'ประชิด / แนวหน้าสนับสนุน',
  'A cheerful young squire with two dark braids, a cream kepi with a brown feather and a longsword nearly as tall as her. She drills every morning and never lets a friend fight alone.': 'อัศวินฝึกหัดสาวร่าเริง ผมเปียสีเข้มสองข้าง สวมหมวกเคปิสีครีมปักขนนกสีน้ำตาล และถือดาบยาวที่สูงเกือบเท่าตัวเธอ เธอฝึกซ้อมทุกเช้าและไม่เคยปล่อยให้เพื่อนสู้เพียงลำพัง',
  'Squire\'s Resolve': 'ปณิธานอัศวินฝึกหัด',
  'Every 4th swing: Heavy Cut (x1.6, stun). Under half HP: -15% damage taken.': 'ฟันครั้งที่ 4 เป็นฟันหนัก (x1.6 + สตัน) HP ต่ำกว่าครึ่ง: รับดาเมจ -15%',
  'Sword Combo': 'คอมโบดาบ',
  'A quick two-hit longsword combo (120°, 120 px): 8 dmg per slash, light knockback.': 'ฟันดาบยาวต่อเนื่องสองครั้งอย่างรวดเร็ว (120°, 120 px): ดาเมจ 8 ต่อครั้ง กระแทกถอยเล็กน้อย',
  'Lunge Bash': 'พุ่งแทงกระแทก',
  'Lunges 240 px: 32 dmg to every monster in the way, 0.8 s stun + knockback.': 'พุ่ง 240 px: ดาเมจ 32 ใส่มอนสเตอร์ทุกตัวที่ขวางทาง สตัน 0.8 วิ. + กระแทกถอย',
  'Rallying Whirl': 'วงดาบปลุกใจ',
  '3 sword whirls (22 dmg) + shockwave ring (44 dmg). Allies in 420 px: +20% ATK, 8 s.': 'หมุนดาบ 3 รอบ (ดาเมจ 22) + วงคลื่นกระแทก (ดาเมจ 44) เพื่อนในระยะ 420 px: ATK +20% นาน 8 วิ.',
  'RALLYING WHIRL!': 'วงดาบปลุกใจ!',
  'HEAVY CUT': 'ฟันหนัก',
  'ATK UP': 'ATK เพิ่ม',
  // ---------------------------------------------------------------- camp chatter (scenes/hub_npc.js LINES.brynn)
  'I polish my sword every night. It is longer than my bed, so it takes a while.': 'ฉันขัดดาบทุกคืน มันยาวกว่าเตียงฉันอีก เลยใช้เวลานานหน่อย',
  'The feather on my cap is from a hawk who stole my lunch. We are friends now.': 'ขนนกบนหมวกฉันได้มาจากเหยี่ยวที่ขโมยข้าวกลางวันฉัน ตอนนี้เราเป็นเพื่อนกันแล้ว',
  'One day I will be a real knight. Until then, I am a very loud squire!': 'สักวันฉันจะเป็นอัศวินตัวจริง ระหว่างนี้ฉันเป็นอัศวินฝึกหัดที่เสียงดังมากไปก่อน!',
  'Braids are practical. Nothing gets in my eyes when I lunge.': 'ผมเปียนี่ใช้งานได้ดีนะ เวลาพุ่งแทงจะได้ไม่มีอะไรมาบังตา',
  'One hundred lunges before breakfast. Two hundred if I overslept.': 'พุ่งแทงร้อยครั้งก่อนมื้อเช้า สองร้อยครั้งถ้าตื่นสาย',
  'My captain says a good squire guards the camp first. So I am guarding. Very hard.': 'กัปตันของฉันบอกว่าอัศวินฝึกหัดที่ดีต้องเฝ้าค่ายก่อน ฉันก็เลยเฝ้าอยู่ เฝ้าอย่างตั้งใจเลย',
  'When I spin my sword, everyone cheers. Then I get dizzy. They still cheer.': 'เวลาฉันหมุนดาบ ทุกคนส่งเสียงเชียร์ แล้วฉันก็เวียนหัว แต่พวกเขาก็ยังเชียร์อยู่ดี',
  'This kepi was my mother\'s. She was a squire too.': 'หมวกเคปิใบนี้เป็นของแม่ฉัน แม่ก็เคยเป็นอัศวินฝึกหัดเหมือนกัน',
  // ---------------------------------------------------------------- banter pools (game/banter.js)
  'Quiet room. I will keep my sword up anyway.': 'ห้องเงียบดีนะ แต่ฉันจะยกดาบเตรียมไว้อยู่ดี',
  'Left foot, right foot, sword up. Just like drills.': 'เท้าซ้าย เท้าขวา ยกดาบขึ้น เหมือนตอนฝึกเลย',
  'Is that your best? My drill sergeant hits harder!': 'แค่นี้เองเหรอ? ครูฝึกของฉันตีแรงกว่านี้อีก!',
  'Come on, then! I have been practising all week!': 'เข้ามาเลย! ฉันซ้อมมาทั้งอาทิตย์แล้วนะ!',
  'Squire\'s honour!': 'เพื่อเกียรติของอัศวินฝึกหัด!',
  'One down! Next!': 'ล้มไปหนึ่ง! ตัวต่อไป!',
  'Nice one! I am writing that move down!': 'เยี่ยมเลย! ฉันจะจดท่านั้นไว้!',
  'That was knight-level! Teach me!': 'นั่นมันระดับอัศวินเลยนะ! สอนฉันบ้างสิ!',
  'Hold on! Squire coming through!': 'อดทนไว้! อัศวินฝึกหัดกำลังไป!',
  'Stay behind me! I have got this!': 'อยู่ข้างหลังฉันนะ! ฉันจัดการเอง!',
  'Thank you! I owe you a lunch. A big one.': 'ขอบคุณนะ! ฉันติดข้าวนายหนึ่งมื้อ มื้อใหญ่ด้วย',
  'You saved me! I will tell everyone at the barracks!': 'นายช่วยชีวิตฉันไว้! ฉันจะไปเล่าให้ทุกคนที่ค่ายฟังเลย!',
  'That one is HUGE. Okay. Deep breath. Swords up!': 'ตัวนั้นใหญ่มาก! โอเค หายใจลึก ๆ ยกดาบขึ้น!',
  'A real monster! This is what squires train for!': 'สัตว์ประหลาดของจริง! นี่แหละที่อัศวินฝึกหัดฝึกมาเพื่อสิ่งนี้!',
  'Scared? A little. But my sword is not!': 'กลัวไหมเหรอ? นิดหน่อย แต่ดาบของฉันไม่กลัวนะ!',
  'Stand with me. Squires never run!': 'ยืนเคียงข้างฉันไว้ อัศวินฝึกหัดไม่มีวันหนี!',
  'Flag up! Squad, hold the line!': 'ธงขึ้นแล้ว! ทุกคน ตั้งแนวไว้!',
  'I will guard it like my own feather!': 'ฉันจะเฝ้ามันเหมือนขนนกบนหมวกของฉันเลย!',
  'Room clear! Squad, well done!': 'เคลียร์ห้องแล้ว! ทุกคนเก่งมาก!',
  'Did you see that? I did not trip once!': 'เห็นไหม? ฉันไม่สะดุดเลยสักครั้ง!',
  // duo scripts
  'Sir Bram! You are a squire too? Let us train together!': 'ท่านแบรม! ท่านก็เป็นอัศวินฝึกหัดเหมือนกันเหรอ? มาซ้อมด้วยกันสิ!',
  'Me? Sure! I am very good at standing in front of things.': 'ข้าน่ะเหรอ? ได้เลย! ข้าเก่งเรื่องยืนขวางหน้าคนอื่นมาก',
  'Then I will stand right next to you!': 'งั้นฉันจะยืนอยู่ข้าง ๆ ท่านเลย!',
  'Young Brynn, you fight with a big heart.': 'บรินผู้เยาว์ เจ้าต่อสู้ด้วยหัวใจที่ยิ่งใหญ่',
  'Thank you, my lord! I am working on the big sword part.': 'ขอบคุณค่ะท่านลอร์ด! ส่วนเรื่องดาบใหญ่ ฉันยังฝึกอยู่',
  'The heart matters more. The sword will follow.': 'หัวใจสำคัญกว่า แล้วดาบจะตามมาเอง',
};

// ---------------------------------------------------------------- camp chatter with the adventurer's name
const NAMED = {
  '{name}! Squire Brynn reporting! The camp is safe!': '{name}! อัศวินฝึกหัดบรินรายงานตัว! ค่ายปลอดภัยดี!',
  'Welcome back, {name}! Did you bring me any new sword moves?': 'ยินดีต้อนรับกลับ {name}! มีท่าดาบใหม่ ๆ มาฝากฉันไหม?',
  '{name}! Spar with me before dinner?': '{name}! มาประลองดาบกับฉันก่อนมื้อเย็นไหม?',
  'Ah, {name}! I kept your seat by the fire warm!': 'อา {name}! ฉันจองที่นั่งข้างกองไฟไว้ให้แล้วนะ!',
  'Victory, {name}! That deserves a salute!': 'ชนะแล้ว {name}! แบบนี้ต้องทำความเคารพหน่อย!',
  'We will train harder, {name}. Next time we win.': 'เราจะฝึกให้หนักขึ้น {name} คราวหน้าเราต้องชนะ',
};
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const who = (n) => (n === 'friend' ? 'เพื่อน' : n);
export const rules = Object.keys(NAMED).map((en) => [
  new RegExp('^' + esc(en).replace('\\{name\\}', '(.{1,40}?)') + '$'),
  (m) => NAMED[en].replace('{name}', () => who(m[1])),
]);
export default Object.assign(DICT, NAMED);
