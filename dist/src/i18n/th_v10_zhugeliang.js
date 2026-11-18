// Thai for V10 Zhuge Liang (heroes.js HEROES.zhugeliang): voice, ability callouts, hero card text, camp chatter
// (scenes/hub_npc.js LINES.zhugeliang), banter pools + duo scripts (game/banter.js). Zhuge Liang = ข้า / ท่าน·เจ้า (calm,
// wise, polite strategist; serves Liu Bei, borrowed the east wind at Red Cliffs). Hero names stay in Latin script.
const DICT = {
  // ---------------------------------------------------------------- voice (heroes.js HEROES.zhugeliang.voice)
  'A wounded strategist still has his plans... but a healer would be welcome.': 'กุนซือที่บาดเจ็บยังมีแผนการอยู่... แต่ถ้ามีคนช่วยรักษาก็ดีไม่น้อย',
  'The night hides the enemy. It also hides us. Patience.': 'ราตรีซ่อนศัตรูไว้ แต่ก็ซ่อนพวกเราไว้เช่นกัน ใจเย็นไว้',
  'I cannot read a battlefield I cannot see...': 'สนามรบที่มองไม่เห็น ข้าก็อ่านเกมไม่ออก...',
  'Rise, banner. Every plan needs a flag to stand under.': 'ตั้งขึ้นเถิดธง แผนการทุกแผนต้องมีธงให้ยืนหยัด',
  'Just as I planned. The flag is ours.': 'เป็นไปตามแผน ธงเป็นของเราแล้ว',
  'The flag fell? Then the enemy has shown me where to strike.': 'ธงล้มรึ? เช่นนั้นศัตรูก็บอกข้าแล้วว่าควรโจมตีที่ใด',
  'Up, my friend. My plan still needs you.': 'ลุกขึ้นเถิดสหาย แผนของข้ายังต้องการเจ้า',
  'Lord Liu Bei... forgive this humble strategist...': 'ท่าน Liu Bei... โปรดอภัยให้กุนซือผู้ต่ำต้อยผู้นี้ด้วย...',
  'As foreseen.': 'ดังที่คาดไว้',
  'Zhuge Liang, at your service. Lord Liu Bei visited my cottage three times. You only had to call once.': 'Zhuge Liang ยินดีรับใช้ ท่าน Liu Bei มาเยือนกระท่อมข้าถึงสามครั้ง แต่เจ้าเรียกเพียงครั้งเดียวก็พอ',
  'White dragons, descend!': 'มังกรขาว จงลงมา!',
  'East wind, answer me! Let the storm begin!': 'ลมตะวันออก จงตอบรับข้า! พายุจงโหมกระหน่ำ!',
  'Liu Bei came to my thatched cottage three times. The third time, I had tea ready.': 'Liu Bei มาที่กระท่อมมุงจากของข้าถึงสามครั้ง ครั้งที่สามข้าเตรียมน้ำชาไว้รอแล้ว',
  'The wind always turns. A wise man waits with his fan open.': 'ลมย่อมเปลี่ยนทิศเสมอ ผู้มีปัญญาย่อมรอพร้อมพัดที่กางไว้',
  'At Red Cliffs I borrowed the east wind. I still have not given it back.': 'ที่ผาแดงข้ายืมลมตะวันออกมา จนบัดนี้ยังไม่ได้คืนเลย',
  'Miss': 'พลาด',
  // ---------------------------------------------------------------- hero card text (heroes.js) - names stay Latin
  'Sleeping Dragon': 'มังกรหลับ',
  'Ranged Magic / Control': 'เวทระยะไกล / ควบคุม',
  'The calm young strategist of Shu in a white Taoist robe, never without his crane-feather fan. Liu Bei visited his cottage three times to ask for his help. He can call the east wind.': 'กุนซือหนุ่มผู้สุขุมแห่งจ๊กในชุดนักพรตสีขาว ไม่เคยห่างพัดขนนกกระเรียน Liu Bei ไปเยือนกระท่อมของเขาถึงสามครั้งเพื่อขอความช่วยเหลือ เขาเรียกลมตะวันออกได้',
  'Grand Strategist': 'ยอดกุนซือ',
  'Every plan is ready early: skill cooldown 15% shorter': 'แผนการพร้อมก่อนเสมอ: คูลดาวน์สกิลลดลง 15%',
  'Feather Gust': 'ลมพัดขนนก',
  'A sweep of the crane-feather fan sends a jade wind blade (800 px) that pierces one monster: 11 dmg.': 'โบกพัดขนนกกระเรียนส่งใบมีดลมสีหยก (800 px) ทะลุมอนสเตอร์ได้ 1 ตัว: ดาเมจ 11',
  'White Dragon Flock': 'ฝูงมังกรขาว',
  'Summons a flock of 5 glowing white dragons that soar up and dive together onto the monsters around the aim point (r 260, up to 620 px away), each striking a different foe: 24 dmg in a 95 px burst of white-and-jade light.': 'อัญเชิญฝูงมังกรขาวเรืองแสง 5 ตัว ทะยานขึ้นฟ้าแล้วพุ่งดิ่งลงพร้อมกันใส่มอนสเตอร์รอบจุดเล็ง (r 260, ไกลสุด 620 px) แต่ละตัวโจมตีศัตรูคนละตัว: ดาเมจ 24 ในวงแสงขาวหยก 95 px',
  'Call the East Wind': 'เรียกลมตะวันออก',
  'Calls a violent storm over the whole room for 20 s. Every 2 s lightning strikes EVERY monster for 50% of his M.ATK (ignores DEF / M.DEF). While the storm lasts all monsters are slowed by 25% and blinded: each of their attacks has a 25% chance to miss. Casting again refreshes the storm.': 'เรียกพายุรุนแรงปกคลุมทั้งห้อง 20 วิ. ทุก 2 วิ. สายฟ้าฟาดมอนสเตอร์ทุกตัว ดาเมจ 50% ของ M.ATK (ไม่สนใจ DEF / M.DEF) ระหว่างพายุ มอนสเตอร์ทุกตัวช้าลง 25% และตาพร่า: การโจมตีแต่ละครั้งมีโอกาสพลาด 25% ใช้ซ้ำจะรีเซ็ตเวลาพายุ',
  // ---------------------------------------------------------------- costumes (data/skins.js SKINS.zhugeliang)
  'White Taoist Sage (original)': 'นักพรตชุดขาว (ต้นฉบับ)',
  // ---------------------------------------------------------------- camp chatter (scenes/hub_npc.js LINES.zhugeliang)
  'The east wind will come. It always does, if you are patient.': 'ลมตะวันออกจะมา มันมาเสมอ ขอเพียงอดทนรอ',
  'Liu Bei came to my cottage three times. The third time, I had tea ready.': 'Liu Bei มาที่กระท่อมข้าถึงสามครั้ง ครั้งที่สามข้าเตรียมน้ำชาไว้รอแล้ว',
  'A fan is a fine weapon. It cools the mind before the battle.': 'พัดเป็นอาวุธชั้นดี มันช่วยให้ใจเย็นก่อนออกศึก',
  'I read the stars last night. They say we should eat first.': 'เมื่อคืนข้าดูดาว ดวงดาวบอกว่าเราควรกินข้าวก่อน',
  'Zhang Fei calls me fan boy. I call him my favourite variable.': 'Zhang Fei เรียกข้าว่าเจ้าหนุ่มพัด ข้าเรียกเขาว่าตัวแปรที่ข้าโปรดปราน',
  'Every book in this camp is a battle plan, if you read it the right way.': 'หนังสือทุกเล่มในค่ายนี้คือแผนการรบ หากอ่านให้ถูกวิธี',
  'The white dragons sleep in my fan. Do not wake them for nothing.': 'มังกรขาวหลับอยู่ในพัดของข้า อย่าปลุกมันโดยไร้เหตุ',
  // ---------------------------------------------------------------- banter pools (game/banter.js)
  'The wind is shifting. I can feel it in my fan.': 'ลมกำลังเปลี่ยนทิศ ข้ารู้สึกได้จากพัดของข้า',
  'A good strategist rests before the battle, not during it.': 'กุนซือที่ดีพักผ่อนก่อนศึก ไม่ใช่ระหว่างศึก',
  'Your footwork is bold. A little planning would make it brilliant.': 'ฝีเท้าเจ้ากล้าหาญนัก วางแผนอีกสักนิดจะยอดเยี่ยมเลย',
  'Charging first and thinking later? Zhang Fei would be proud.': 'บุกก่อนแล้วค่อยคิด? Zhang Fei คงภูมิใจในตัวเจ้า',
  'One move, one less enemy.': 'เดินหนึ่งตา ศัตรูหายไปหนึ่ง',
  'Excellent! Exactly as I planned. Well, almost.': 'ยอดเยี่ยม! ตรงตามแผนเป๊ะ ...ก็เกือบ ๆ',
  'A fine stroke, my friend!': 'โจมตีได้งดงามสหาย!',
  'Hold your ground! The wind is coming!': 'ยืนหยัดไว้! ลมกำลังมา!',
  'Fall back to me! I have a plan!': 'ถอยมาทางข้า! ข้ามีแผน!',
  'Thank you. Even a strategist needs a friend at his side.': 'ขอบคุณ แม้แต่กุนซือก็ต้องมีสหายอยู่เคียงข้าง',
  'You saved me. I will repay you with a better plan.': 'เจ้าช่วยข้าไว้ ข้าจะตอบแทนด้วยแผนที่ดีกว่าเดิม',
  'A giant? Then we will out-think it.': 'ยักษ์รึ? เช่นนั้นเราก็เอาชนะมันด้วยปัญญา',
  'Big enemies fall hardest. Watch its feet.': 'ศัตรูตัวใหญ่ล้มแรงที่สุด จับตาดูเท้ามันไว้',
  'Fear is only a fog. The wind will clear it.': 'ความกลัวเป็นเพียงหมอก ลมจะพัดมันไปเอง',
  'Stay calm. Calm minds win battles.': 'ใจเย็นไว้ ใจที่สงบคือผู้ชนะศึก',
  'The flag stands. Every plan needs a banner.': 'ธงยังตั้งอยู่ แผนการทุกแผนต้องมีธง',
  'Well held! Now the enemy must come to us.': 'รักษาไว้ได้ดี! ตอนนี้ศัตรูต้องมาหาเราเอง',
  'Victory, as the stars foretold.': 'ชัยชนะ ดังที่ดวงดาวทำนายไว้',
  'A clean battle. Now, some tea.': 'ศึกที่เรียบร้อย ทีนี้ขอน้ำชาสักถ้วย',
  // duo scripts
  'My lord, you came to my cottage three times. I still owe you for the walk.': 'นายท่าน ท่านมาที่กระท่อมข้าถึงสามครั้ง ข้ายังติดค่าเดินทางท่านอยู่เลย',
  'Kongming, your counsel is worth a hundred walks.': 'ขงเบ้ง คำแนะนำของเจ้าคุ้มค่ากว่าการเดินร้อยครั้ง',
  'Then I will keep counting, my lord.': 'เช่นนั้นข้าจะนับต่อไปนะนายท่าน',
  'Hey, fan boy! Can your feathers stop an army?': 'เฮ้ย เจ้าหนุ่มพัด! ขนนกของเจ้าหยุดกองทัพได้รึ?',
  'They stopped yours at the training field, General Zhang.': 'ก็หยุดกองทัพของท่านที่ลานฝึกได้นี่ ท่านแม่ทัพเตียว',
  'HAHA! ...Wait. That was you?': 'ฮ่าฮ่า! ...เดี๋ยวนะ นั่นเจ้าเองรึ?',
};

// ---------------------------------------------------------------- camp chatter with the adventurer's name
const NAMED = {
  'Welcome back, {name}. I foresaw your return. Roughly.': 'ยินดีต้อนรับกลับ {name} ข้าคาดไว้แล้วว่าเจ้าจะกลับมา ...คร่าว ๆ',
  '{name}, sit. The tea is warm and the plan is ready.': '{name} นั่งก่อน น้ำชายังอุ่น และแผนการก็พร้อมแล้ว',
  'Ah, {name}. The wind told me you were near.': 'อา {name} สายลมบอกข้าว่าเจ้าอยู่ใกล้ ๆ',
  '{name}! Good. My plan needed one more brave friend.': '{name}! ดีมาก แผนของข้าต้องการสหายผู้กล้าอีกสักคน',
  'A flawless plan, {name}. Well executed.': 'แผนไร้ที่ติ {name} ทำได้ดีมาก',
  'A setback, {name}. The wind will turn for us next time.': 'พลาดไปหน่อย {name} คราวหน้าลมจะเปลี่ยนมาเข้าทางเรา',
};
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const who = (n) => (n === 'friend' ? 'เพื่อน' : n);
export const rules = Object.keys(NAMED).map((en) => [
  new RegExp('^' + esc(en).replace('\\{name\\}', '(.{1,40}?)') + '$'),
  (m) => NAMED[en].replace('{name}', () => who(m[1])),
]);
export default Object.assign(DICT, NAMED);
