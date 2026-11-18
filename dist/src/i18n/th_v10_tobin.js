// Thai for V10 Tobin (heroes.js HEROES.tobin): voice, ability callouts, hero card text, camp chatter
// (scenes/hub_npc.js LINES.tobin), banter pools + duo scripts (game/banter.js). Tobin = โทบิน (cheerful boy tinkerer:
// ฉัน / นาย, ครับ to elders; Fen = เฟน, Huang Zhong = ฮองตง). Hero names in UI stay in Latin script.
const DICT = {
  // ---------------------------------------------------------------- voice + hero card (heroes.js HEROES.tobin)
  'Ow! That dented my goggles. And me.': 'โอ๊ย! แว่นฉันบุบเลย ตัวฉันด้วย',
  'Dark... I should have built a lantern into my cap.': 'มืดจัง... ฉันน่าจะติดตะเกียงไว้ที่หมวก',
  'I cannot see the target! Turret, you aim!': 'มองไม่เห็นเป้า! ป้อม นายเล็งแทนที!',
  'Up, banner! I tightened every bolt on you!': 'ขึ้นไปเลยธง! ฉันขันน็อตเธอทุกตัวแล้ว!',
  'The flag is ours! Precision engineering!': 'ธงเป็นของเราแล้ว! วิศวกรรมความแม่นยำ!',
  'They took our flag? I will build a bigger crossbow.': 'พวกมันชิงธงไปเหรอ? ฉันจะสร้างหน้าไม้ที่ใหญ่กว่าเดิม',
  'Up you go! Quick repair, good as new!': 'ลุกขึ้น! ซ่อมด่วน ใหม่เอี่ยมเหมือนเดิม!',
  'Need... a spare part...': 'ต้องการ... อะไหล่...',
  'Tobin, crossbow tinker. Do not touch the gears, they bite.': 'โทบิน ช่างหน้าไม้ อย่าแตะเฟืองนะ มันงับ',
  'Owl, deploy!': 'นกฮูก ประจำที่!',
  'OVERCHARGE': 'โอเวอร์ชาร์จ',
  'BROKEN': 'พังแล้ว',
  'Ballista ready! Fire!': 'บัลลิสตาพร้อม! ยิง!',
  'Brass Bolt Tinker': 'ช่างกลหน้าไม้ทองเหลือง',
  'Ranged DPS / Gadgets': 'ดาเมจระยะไกล / อุปกรณ์กล',
  'An orange-haired young tinkerer with brass goggles on his leather cap and a crossbow he rebuilt himself, gear by gear. If it shoots, he can make it shoot faster. If it does not shoot, he can fix that too.': 'ช่างกลหนุ่มผมสีส้ม สวมหมวกหนังที่มีแว่นทองเหลือง ถือหน้าไม้ที่เขาประกอบใหม่เองทีละเฟือง ถ้ามันยิงได้ เขาทำให้มันยิงเร็วขึ้นได้ ถ้ามันยิงไม่ได้ เขาก็ซ่อมได้',
  'Tinker\'s Aim': 'ศูนย์เล็งช่างกล',
  'Every 5th bolt is a Charged Bolt: x1.8 damage, strong knockback, and his owl fires one at the same foe.': 'ลูกธนูทุกดอกที่ 5 เป็นลูกชาร์จ: ดาเมจ x1.8 กระแทกถอยแรง และนกฮูกของเขาจะยิงลูกชาร์จใส่ศัตรูตัวเดียวกัน',
  'Crossbow Bolt': 'ลูกหน้าไม้',
  'A fast crossbow bolt (900 px): 12 dmg, then pierces 1 more foe for 60%.': 'ลูกหน้าไม้ความเร็วสูง (900 px): ดาเมจ 12 แล้วทะลุศัตรูอีก 1 ตัวด้วยดาเมจ 60%',
  'Clockwork Owl': 'นกฮูกไขลาน',
  'Tosses an owl turret (8 s, 30% of his HP, monsters can hit it): 6 dmg every 0.6 s to foes in 550 px. Re-cast: Overcharge.': 'โยนป้อมนกฮูก (8 วิ. HP 30% ของเขา มอนสเตอร์โจมตีมันได้): ดาเมจ 6 ทุก 0.6 วิ. ใส่ศัตรูในระยะ 550 px ร่ายซ้ำ: โอเวอร์ชาร์จ',
  'Ballista Bolt': 'ลูกบัลลิสตา',
  'Fires a huge ballista bolt 1300 px straight ahead (120 px wide): 50 dmg and a big knockback to every foe it passes.': 'ยิงลูกบัลลิสตายักษ์พุ่งตรงไป 1300 px (กว้าง 120 px): ดาเมจ 50 และกระแทกถอยแรงใส่ศัตรูทุกตัวที่ผ่าน',
  'BALLISTA BOLT!': 'ลูกบัลลิสตา!',
  'CHARGED': 'ชาร์จ',
  // ---------------------------------------------------------------- camp chatter (scenes/hub_npc.js LINES.tobin)
  'I took my crossbow apart and put it back together. There is one spare gear. It is fine.': 'ฉันถอดหน้าไม้ออกแล้วประกอบกลับ เหลือเฟืองอยู่หนึ่งอัน ไม่เป็นไรหรอก',
  'These goggles are for sparks. And for looking cool.': 'แว่นนี่ไว้กันประกายไฟ แล้วก็ไว้ดูเท่',
  'Fen says bows are better. Fen has never met my turret.': 'เฟนบอกว่าธนูดีกว่า เฟนยังไม่เคยเจอป้อมของฉัน',
  'My turret needs a name. I am thinking Mister Bolts.': 'ป้อมของฉันต้องมีชื่อ ฉันคิดว่าจะชื่อคุณโบลต์',
  'Brass is the best metal. It shines AND it shoots.': 'ทองเหลืองคือโลหะที่ดีที่สุด ทั้งเงาวับและยิงได้',
  'I once built a crossbow that shoots sandwiches. Lunch delivery!': 'ฉันเคยสร้างหน้าไม้ที่ยิงแซนด์วิช ส่งอาหารกลางวันไง!',
  'The ballista folds into my backpack. Mostly.': 'บัลลิสตาพับเก็บใส่เป้ได้ ส่วนใหญ่นะ',
  'If you hear clicking at night, that is just me tuning springs.': 'ถ้าได้ยินเสียงแกร๊ก ๆ ตอนกลางคืน ก็แค่ฉันกำลังปรับสปริงอยู่',
  // ---------------------------------------------------------------- banter pools (game/banter.js)
  'Hm. This room has terrible ventilation.': 'อืม ห้องนี้ระบายอากาศแย่มาก',
  'Let me oil the trigger. Just in case.': 'ขอหยอดน้ำมันไกปืนหน่อย เผื่อไว้',
  'Hold still! I am calibrating!': 'อยู่นิ่ง ๆ! ฉันกำลังปรับศูนย์!',
  'You are bigger than my practice targets. Thanks!': 'นายตัวใหญ่กว่าเป้าซ้อมของฉันอีก ขอบใจนะ!',
  'Bullseye!': 'เข้าเป้า!',
  'Clean shot!': 'ยิงสวย!',
  'Nice! Can I study that move?': 'เยี่ยม! ขอศึกษาท่านั้นหน่อยได้ไหม?',
  'Great hit! Precision!': 'ตีได้เยี่ยม! แม่นยำสุด ๆ!',
  'Hold on! Covering fire!': 'อดทนไว้! ฉันยิงคุ้มกันให้!',
  'Stay down, my turret has you!': 'หมอบไว้ ป้อมของฉันคุ้มกันนายอยู่!',
  'Thanks! I owe you a free repair.': 'ขอบใจ! ฉันติดค่าซ่อมฟรีนายหนึ่งครั้ง',
  'You saved me! I will name a gear after you.': 'นายช่วยฉันไว้! ฉันจะตั้งชื่อเฟืองตามชื่อนาย',
  'That is a big target. I need a bigger bolt.': 'เป้าใหญ่ขนาดนั้น ฉันต้องใช้ลูกธนูที่ใหญ่กว่านี้',
  'Ballista time!': 'ได้เวลาบัลลิสตาแล้ว!',
  'Scared? Me? I am just checking my gears.': 'กลัวเหรอ? ฉันเนี่ยนะ? ฉันแค่เช็คเฟืองอยู่',
  'Stay behind the turret. It never blinks.': 'อยู่หลังป้อมไว้ มันไม่เคยกะพริบตา',
  'Flag secured! Bolted down tight!': 'ยึดธงได้แล้ว! ขันน็อตแน่นหนา!',
  'Nobody gets near it. My turret is watching.': 'ไม่มีใครเข้าใกล้ได้ ป้อมของฉันจับตาอยู่',
  'All clear! Not one bolt wasted.': 'เคลียร์หมด! ไม่เปลืองลูกธนูสักดอก',
  'Done! Time to pick up my bolts.': 'เสร็จงาน! ได้เวลาเก็บลูกธนูแล้ว',
  // duo scripts
  'Fen! Bet my crossbow can outshoot your bow.': 'เฟน! พนันกันไหมว่าหน้าไม้ของฉันยิงชนะธนูของนาย',
  'Bows do not need oil, Tobin.': 'ธนูไม่ต้องหยอดน้ำมันนะ โทบิน',
  'Bows also do not have a turret. Checkmate.': 'ธนูก็ไม่มีป้อมยิงเหมือนกัน รุกฆาต',
  'Boy! What is that contraption?': 'เจ้าหนู! เครื่องนั่นมันอะไรกัน?',
  'A crossbow, General! Want to try it?': 'หน้าไม้ครับท่านแม่ทัพ! อยากลองไหมครับ?',
  'Hmph. ...Show me how the gears work.': 'ฮึ ...สอนข้าหน่อยว่าเฟืองมันทำงานยังไง',
};

// ---------------------------------------------------------------- camp chatter with the adventurer's name
const NAMED = {
  '{name}! You are back! Need anything repaired?': '{name}! กลับมาแล้ว! มีอะไรต้องซ่อมไหม?',
  'Welcome back, {name}. I upgraded the camp gate. It squeaks less now.': 'ยินดีต้อนรับกลับ {name} ฉันอัปเกรดประตูค่ายแล้ว ตอนนี้เสียงเอี๊ยดน้อยลง',
  '{name}! Come see my new gear trick!': '{name}! มาดูกลเฟืองใหม่ของฉันสิ!',
  'Ah, {name}. Careful, the bench is covered in springs.': 'อา {name} ระวังนะ บนม้านั่งมีสปริงเต็มเลย',
  'Perfect shot, {name}! Precision engineering!': 'ยิงได้สมบูรณ์แบบ {name}! วิศวกรรมความแม่นยำ!',
  'Back to the workbench, {name}. Next time we win.': 'กลับไปที่โต๊ะช่างกัน {name} คราวหน้าเราชนะแน่',
};
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const who = (n) => (n === 'friend' ? 'เพื่อน' : n);
export const rules = Object.keys(NAMED).map((en) => [
  new RegExp('^' + esc(en).replace('\\{name\\}', '(.{1,40}?)') + '$'),
  (m) => NAMED[en].replace('{name}', () => who(m[1])),
]);
export default Object.assign(DICT, NAMED);
