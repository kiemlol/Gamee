// Thai for V10 Zhao Yun (heroes.js HEROES.zhaoyun): voice, ability callout, hero card text, camp chatter
// (scenes/hub_npc.js LINES.zhaoyun), banter pools + duo scripts (game/banter.js). Zhao Yun = ข้า / ท่าน·เจ้า (loyal, brave,
// gentle; protects the young lord Adou = อาเต๊า). Hero names stay in Latin script in both languages ("Zhao Yun").
const DICT = {
  // ---------------------------------------------------------------- voice (heroes.js HEROES.zhaoyun.voice)
  'I am hurt... but the young lord is safe. That is enough.': 'ข้าบาดเจ็บ... แต่องค์ชายน้อยปลอดภัย เท่านั้นก็พอแล้ว',
  'The dark is deep. Stay close, little one. I am here.': 'ความมืดช่างลึกนัก อยู่ใกล้ ๆ ไว้นะเจ้าตัวน้อย ข้าอยู่ตรงนี้',
  'I cannot see! Hold on tight, Adou!': 'ข้ามองไม่เห็น! เกาะไว้แน่น ๆ นะ อาเต๊า!',
  'Rise, banner. Light the road home.': 'ขึ้นไปเถิดธง ส่องทางกลับบ้านให้ที',
  'The flag is ours. The people can rest tonight.': 'ธงเป็นของเราแล้ว คืนนี้ชาวบ้านได้พักผ่อนเสียที',
  'The flag has fallen? I will ride through them and take it back!': 'ธงล้มงั้นรึ? ข้าจะฝ่าพวกมันไปชิงคืนมาเอง!',
  'Take my hand. No one is left behind on my watch.': 'จับมือข้าไว้ ตราบใดที่ข้ายังเฝ้าอยู่ จะไม่มีใครถูกทิ้งไว้ข้างหลัง',
  'Young lord... forgive me...': 'องค์ชายน้อย... อภัยให้ข้าด้วย...',
  'Through!': 'ฝ่าไป!',
  'Zhao Yun of Changshan, at your service. Shh, the young lord is sleeping.': 'Zhao Yun แห่งเสียงสาน ยินดีรับใช้ ชู่ว์ องค์ชายน้อยกำลังหลับอยู่',
  'White Dragon, charge!': 'มังกรขาว บุก!',
  'Out of my way! I ride through!': 'หลีกไป! ข้าจะฝ่าไปให้ได้!',
  'At Changban I rode through a whole army with the young lord on my back. He slept the entire time.': 'ที่เนินเตียงปันข้าฝ่าทัพทั้งกองโดยมีองค์ชายน้อยอยู่บนหลัง เขาหลับตลอดทางเลย',
  'A spear protects best when the heart behind it is gentle.': 'ทวนจะปกป้องได้ดีที่สุด เมื่อหัวใจของผู้ถือนั้นอ่อนโยน',
  'Adou is asleep. Please speak softly. ...Thank you.': 'อาเต๊าหลับอยู่ ช่วยพูดเบา ๆ หน่อยนะ ...ขอบคุณ',
  'BREAK THROUGH THE RANKS!': 'ฝ่าทัพ!',
  'STUN': 'มึนงง',
  // ---------------------------------------------------------------- hero card text (heroes.js) - names stay Latin
  'Dragon of Changshan': 'มังกรแห่งเสียงสาน',
  'Melee / Dive Assassin': 'ระยะประชิด / นักลอบสังหารบุกทะลวง',
  'A young general in white armour with a silver Dragon Spear. At Changban he rode alone through a whole army with baby lord Adou tied to his back.': 'แม่ทัพหนุ่มในชุดเกราะสีขาวถือทวนมังกรสีเงิน ที่เนินเตียงปันเขาควบม้าฝ่าทัพทั้งกองเพียงลำพัง โดยมีองค์ชายน้อยอาเต๊าผูกไว้บนหลัง',
  'Lone Rider': 'อัศวินเดี่ยว',
  'While no ally is within 300 px: +12% move speed and 10% less damage taken': 'ขณะไม่มีเพื่อนอยู่ในระยะ 300 px: ความเร็วเคลื่อนที่ +12% และรับดาเมจลดลง 10%',
  'Dragon Spear': 'ทวนมังกร',
  'A quick, long spear thrust (70°, 205 px): 15 dmg and knockback.': 'แทงทวนยาวอย่างรวดเร็ว (70°, 205 px): ดาเมจ 15 และผลักกระเด็น',
  'White Dragon Charge': 'มังกรขาวพุ่งทะยาน',
  'Charges 300 px forward in a trail of blinding white light, striking every monster in the way (26 dmg), then finishes with a spear thrust ahead (240 px): 34 dmg. Every monster hit has a 30% chance to be stunned for 1 s.': 'พุ่งไปข้างหน้า 300 px ทิ้งรอยแสงสีขาวเจิดจ้า โจมตีมอนสเตอร์ทุกตัวที่ขวางทาง (ดาเมจ 26) แล้วปิดท้ายด้วยการแทงทวนไปข้างหน้า (240 px): ดาเมจ 34 มอนสเตอร์ทุกตัวที่โดนมีโอกาส 30% ติดมึนงง 1 วิ.',
  'Break Through the Ranks': 'ฝ่าทัพ',
  'Vanishes in white light and reappears BEHIND the target nearest the aim point (up to 620 px), invulnerable while he warps, then unleashes a 5-hit spear flurry (r 160, 18 dmg each) and a final sweep (r 200, 60 dmg). Each monster hit has a 50% chance to be stunned for 1.2 s.': 'หายวับไปในแสงสีขาวแล้วโผล่ขึ้นด้านหลังเป้าหมายที่ใกล้จุดเล็งที่สุด (ไกลสุด 620 px) อมตะระหว่างวาร์ป จากนั้นรัวทวน 5 ครั้ง (r 160, ดาเมจ 18 ต่อครั้ง) และกวาดปิดท้าย (r 200, ดาเมจ 60) มอนสเตอร์ทุกตัวที่โดนมีโอกาส 50% ติดมึนงง 1.2 วิ.',
  // ---------------------------------------------------------------- costumes (data/skins.js SKINS.zhaoyun)
  'Changban Rescuer (original)': 'ผู้ช่วยชีวิตแห่งเนินเตียงปัน (ต้นฉบับ)',
  // ---------------------------------------------------------------- camp chatter (scenes/hub_npc.js LINES.zhaoyun)
  'Shh. Adou is sleeping. ...He sleeps through battles, but not through Zhang Fei.': 'ชู่ว์ อาเต๊าหลับอยู่ ...เขาหลับได้ทั้งที่มีศึก แต่หลับไม่ลงเวลา Zhang Fei ตะโกน',
  'I polish my spear while the young lord naps. Two quiet jobs.': 'ข้าขัดทวนระหว่างที่องค์ชายน้อยงีบ งานเงียบ ๆ สองอย่าง',
  'At Changban the whole army chased me. I only remember the baby laughing.': 'ที่เนินเตียงปันทั้งกองทัพไล่ตามข้า แต่ข้าจำได้แค่เสียงหัวเราะของเด็กน้อย',
  'Rest, friends. I will keep the first watch.': 'พักเถิดสหาย ข้าจะเฝ้ายามกะแรกเอง',
  'White armour shows every speck of mud. I wash it every night.': 'เกราะสีขาวเห็นโคลนทุกจุด ข้าต้องล้างมันทุกคืน',
  'Every book here has a hero in it. Ours has a baby too.': 'หนังสือทุกเล่มที่นี่มีฮีโร่ ของเรามีเด็กน้อยด้วย',
  'Lord Liu Bei trusted me with his son. I will not drop that trust. Or the baby.': 'ท่าน Liu Bei ฝากบุตรชายไว้กับข้า ข้าจะไม่ทำความไว้วางใจนั้นหล่น ...และจะไม่ทำเด็กหล่นด้วย',
  'The training dummy did not stand a chance. Neither did its friend.': 'หุ่นฝึกซ้อมไม่มีทางสู้เลย เพื่อนของมันก็เช่นกัน',
  'Adou likes the songs of Gus. He falls asleep in the first verse.': 'อาเต๊าชอบเพลงของ Gus เขาหลับตั้งแต่ท่อนแรกเลย',
  // ---------------------------------------------------------------- banter pools (game/banter.js)
  'Shh. The young lord just fell asleep. Fight quietly, please.': 'ชู่ว์ องค์ชายน้อยเพิ่งหลับ ช่วยสู้เงียบ ๆ หน่อยนะ',
  'I once rode through a hundred thousand soldiers. This room is cozy by comparison.': 'ข้าเคยฝ่าทหารนับแสน ห้องนี้ถือว่าอบอุ่นสบายเลยทีเดียว',
  'Careful. Adou is watching you, and he is a very strict judge.': 'ระวังนะ อาเต๊ากำลังดูเจ้าอยู่ และเขาเป็นกรรมการที่เข้มงวดมาก',
  'You fight bravely. Now try it without tripping.': 'เจ้าสู้อย่างกล้าหาญ คราวนี้ลองไม่สะดุดดูนะ',
  'One more down. The road is clearing.': 'ล้มไปอีกตัว ทางเริ่มโล่งแล้ว',
  'Well struck! The young lord would clap if he were awake.': 'ฟาดได้สวย! ถ้าองค์ชายน้อยตื่นอยู่คงปรบมือให้แล้ว',
  'A fine blow, friend!': 'ดีมากสหาย!',
  'Hold on! I am riding to you!': 'อดทนไว้! ข้ากำลังไปหาเจ้า!',
  'Stay behind me! No one falls on my watch!': 'อยู่หลังข้าไว้! ตราบใดที่ข้าเฝ้าอยู่ จะไม่มีใครล้ม!',
  'Thank you. Adou and I both owe you one.': 'ขอบคุณ ข้ากับอาเต๊าติดหนี้เจ้าคนละครั้ง',
  'You came back for me. I will not forget it.': 'เจ้ากลับมาช่วยข้า ข้าจะไม่ลืมเลย',
  'A big one. Hold tight, little lord.': 'ตัวใหญ่มาแล้ว เกาะแน่น ๆ นะองค์ชายน้อย',
  'I have faced whole armies. One giant is no wall.': 'ข้าเคยเผชิญทั้งกองทัพ ยักษ์ตัวเดียวขวางข้าไม่ได้หรอก',
  'Fear is just a road we have not ridden yet.': 'ความกลัวเป็นแค่ถนนที่เรายังไม่เคยควบผ่าน',
  'Stay close. My spear lights the way.': 'อยู่ใกล้ ๆ ไว้ ทวนของข้าจะส่องทางให้',
  'The flag stands. The people can sleep tonight.': 'ธงตั้งตระหง่าน คืนนี้ชาวบ้านนอนหลับได้แล้ว',
  'Light for everyone! Even the little ones.': 'แสงสว่างสำหรับทุกคน! เด็กเล็ก ๆ ด้วย',
  'All clear. Adou slept through the whole thing.': 'เคลียร์หมดแล้ว อาเต๊าหลับตลอดการต่อสู้เลย',
  'The road is open. We ride on.': 'ทางเปิดแล้ว เราไปต่อกัน',
  // duo scripts
  'My lord, the young master is safe. As always.': 'นายท่าน องค์ชายน้อยปลอดภัยดี เหมือนเช่นเคย',
  'Zilong, you have saved my son twice. I owe you everything.': 'จูล่ง เจ้าช่วยชีวิตลูกข้าไว้ถึงสองครั้ง ข้าติดค้างเจ้าทุกสิ่ง',
  'You owe me nothing, my lord. Only a quiet night.': 'ท่านไม่ได้ติดค้างอะไรข้าเลยนายท่าน ขอเพียงค่ำคืนที่สงบก็พอ',
  'Zilong! Is it true you rode through a whole army? ALONE?': 'จูล่ง! จริงรึที่เจ้าฝ่าทัพทั้งกอง? คนเดียว?',
  'Not alone. I had Adou.': 'ไม่ได้ไปคนเดียว ข้ามีอาเต๊าไปด้วย',
  'HAHA! The baby counts as an army? Then I want one too!': 'ฮ่าฮ่า! เด็กนับเป็นกองทัพด้วยรึ? งั้นข้าก็อยากได้สักคน!',
  'Zilong. Your spear work is clean. No wasted motion.': 'จูล่ง ฝีมือทวนของเจ้าสะอาดหมดจด ไม่มีท่าที่สูญเปล่า',
  'High praise from the Green Dragon. Thank you, General Guan.': 'คำชมจากมังกรเขียวช่างมีค่า ขอบคุณท่านแม่ทัพกวน',
  'Keep it so.': 'รักษาไว้อย่างนั้น',
};

// ---------------------------------------------------------------- camp chatter with the adventurer's name
const NAMED = {
  'Welcome back, {name}. Shh, the young lord is asleep.': 'ยินดีต้อนรับกลับ {name} ชู่ว์ องค์ชายน้อยหลับอยู่',
  '{name}! Good to see you safe. Adou missed you. I think.': '{name}! ดีใจที่เห็นเจ้าปลอดภัย อาเต๊าคิดถึงเจ้า ...ข้าว่านะ',
  '{name}. The road was long? Sit, rest. I will keep watch.': '{name} ทางไกลใช่ไหม? นั่งพักเถิด ข้าจะเฝ้ายามให้',
  'Well met again, {name}. My spear is ready when you are.': 'ยินดีที่ได้พบอีกครั้ง {name} ทวนของข้าพร้อมเมื่อเจ้าพร้อม',
  'A clean ride, {name}! Well done.': 'ควบได้สวยงาม {name}! ทำได้ดีมาก',
  'We ride again tomorrow, {name}. No one is left behind.': 'พรุ่งนี้เราออกเดินทางกันใหม่ {name} จะไม่มีใครถูกทิ้งไว้ข้างหลัง',
};
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const who = (n) => (n === 'friend' ? 'เพื่อน' : n);
export const rules = Object.keys(NAMED).map((en) => [
  new RegExp('^' + esc(en).replace('\\{name\\}', '(.{1,40}?)') + '$'),
  (m) => NAMED[en].replace('{name}', () => who(m[1])),
]);
export default Object.assign(DICT, NAMED);
