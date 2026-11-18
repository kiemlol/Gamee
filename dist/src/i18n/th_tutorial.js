// Thai for the new-adventurer TUTORIAL (game/tutorial.js TUTORIAL_LINES / TUTORIAL_UI_LINES / NAME_ERROR_LINES, spoken
// in scenes/tutorial.js and the tutorial battle). Voices: Milo = ผม / ครับ (named ไมโล in Thai lines), Bruno = ข้า / เจ้า,
// Neko = ฉัน + เมี้ยว, Margaret = ฉัน / จ้ะ, the player = เรา. Screen labels stay English (UI rule).
// Lines with {name} / {job} are filled before translation: `rules` below match them (the player's name is kept as typed,
// the job name becomes the Thai class name).
const JOB_TH = { Swordman: 'นักดาบ', Thief: 'โจร', Mage: 'จอมเวท', Acolyte: 'นักบวช', Archer: 'นักธนู', Merchant: 'พ่อค้า' };

const DICT = {
  // ---------------------------------------------------------------- meet Milo
  'Whoa! You fell right out of the sky! Are you okay?': 'ว้าว! คุณตกลงมาจากฟ้าเลย! เป็นอะไรรึเปล่าครับ?',
  'Ouch... Where am I? I was just sitting at my computer...': 'โอ๊ย... ที่นี่ที่ไหนเนี่ย? เมื่อกี้เรายังนั่งอยู่หน้าคอมอยู่เลย...',
  'Com-pu-ter? Is that a kind of bread?': 'คอม-พิว-เตอร์? เป็นขนมปังชนิดหนึ่งเหรอครับ?',
  'No! I have to get home! How do I get back?': 'ไม่ใช่! เราต้องกลับบ้าน! จะกลับไปยังไงล่ะ?',
  'Hmm... I have no idea. But do not worry, I will help you find a way home. Promise!': 'อืม... ผมก็ไม่รู้เหมือนกัน แต่ไม่ต้องห่วงนะ ผมจะช่วยหาทางกลับบ้านให้เอง สัญญา!',
  'First things first. What is your name?': 'ก่อนอื่นเลย คุณชื่ออะไรครับ?',
  '{name}! What a great name. Nice to meet you!': '{name}! ชื่อเพราะจัง ยินดีที่ได้รู้จักนะครับ!',
  // ---------------------------------------------------------------- Bruno
  'Ho there! Bruno the blacksmith. Never seen you around here. Who are you?': 'โฮ่! ข้าบรูโน่ ช่างตีเหล็ก ไม่เคยเห็นหน้าเจ้าแถวนี้เลย เจ้าเป็นใครกัน?',
  'I am {name}. I sort of... fell here from another world.': 'เราชื่อ {name} เรา... ตกมาจากอีกโลกนึงน่ะ',
  'Another world, eh? Strange times. So, what is your job? Everyone out here needs one.': 'อีกโลกงั้นรึ? ช่วงนี้มีแต่เรื่องแปลกๆ แล้วเจ้าทำอาชีพอะไร? แถวนี้ใครๆ ก็ต้องมีอาชีพ',
  'My job? Um...': 'อาชีพเหรอ? เอ่อ...',
  'Pick one! A good job makes a good hero.': 'เลือกมาสักอย่างสิ! อาชีพดี สร้างฮีโร่ดี',
  'A {job}! Good choice. Here, take this. Made it myself!': '{job}งั้นรึ! เลือกได้ดี เอ้า รับไปนี่ ข้าตีเองกับมือเลย!',
  'Wow, thank you!': 'ว้าว ขอบคุณมาก!',
  'So, where are you headed?': 'แล้วเจ้าจะไปไหนต่อล่ะ?',
  'Nowhere, really. I guess I will set up camp around here.': 'ไม่มีที่ไปหรอก คงตั้งแคมป์แถวนี้แหละ',
  'Careful. A band of Yellow Turbans hides nearby. They jump on travellers.': 'ระวังด้วยล่ะ แถวนี้มีกลุ่มโจรโพกผ้าเหลืองอาศัยอยู่ ชอบดักทำร้ายนักเดินทาง',
  'Then I am coming with you! Just call me Milo. Off we go!': 'งั้นผมไปช่วยด้วย! เรียกผมว่าไมโลก็พอ ไปกันเลย!',
  // ---------------------------------------------------------------- Margaret + Neko
  'Oh my! You chased off those Yellow Turbans? Thank you so much!': 'ตายแล้ว! พวกเธอไล่โจรโพกผ้าเหลืองพวกนั้นไปได้เหรอ? ขอบคุณมากเลยนะ!',
  'Meow! They kept stealing from my shop. You are heroes!': 'เมี้ยว! พวกนั้นขโมยของร้านฉันอยู่เรื่อย พวกเธอคือฮีโร่ชัดๆ!',
  'I am Margaret, the camp scout. And this is Neko, our shopkeeper.': 'ฉันชื่อ Margaret เป็นหน่วยสอดแนมของแคมป์ ส่วนนี่ Neko แม่ค้าของพวกเราจ้ะ',
  'We will come find you at the camp! Bring coins, purr-haps?': 'เดี๋ยวพวกเราจะไปหาที่แคมป์นะ! เตรียมเหรียญไว้ด้วยล่ะ เหมียว~',
  'Come on, {name}. Time to set up our camp!': 'ไปกันเถอะ {name} ไปตั้งแคมป์ของพวกเรากัน!',
  // ---------------------------------------------------------------- name entry / battle hints (Milo)
  'So your name is {name}? Is that right?': 'ท่านชื่อ {name} ใช่ไหม?',
  'Okay! Tell me again, slowly.': 'ว่าใหม่อีกทีสิ ช้าๆ นะ',
  'Time to warm up! Walk around a little.': 'วอร์มร่างกายกันก่อน! ลองเดินไปมาดูสิครับ',
  'See that straw dummy? Give it a whack!': 'เห็นหุ่นฟางนั่นไหม? ลองฟาดมันดูเลย!',
  'Now try your special skill!': 'ทีนี้ลองใช้สกิลพิเศษดูครับ!',
  'Your power is full! Unleash your ULTIMATE!': 'พลังเต็มแล้ว! ปล่อยท่าไม้ตายเลย!',
  'Here they come! Yellow Turbans! I have got your back!': 'มาแล้ว! โจรโพกผ้าเหลือง! ผมคอยระวังหลังให้เอง!',
  'Nice one!': 'เยี่ยมเลย!',
  'We did it! Those Yellow Turbans ran home crying!': 'เราทำได้! โจรโพกผ้าเหลืองวิ่งร้องไห้กลับบ้านไปแล้ว!',
  'Welcome home, partner! This camp is ours now.': 'ยินดีต้อนรับกลับบ้าน คู่หู! แคมป์นี้เป็นของพวกเราแล้ว',
  'Pick a job first!': 'เลือกอาชีพก่อนนะครับ!',
  'That job is not ready yet. Pick another one!': 'อาชีพนั้นยังไม่พร้อมครับ เลือกอันอื่นก่อนนะ!',
  'Milo joined your team!': 'ไมโลเข้าร่วมทีมแล้ว!',
  // ---------------------------------------------------------------- Bruno's job offer (older adventurers without a job)
  'Ho there, {name}! Every adventurer out here needs a main job. Want to pick yours now?': 'โฮ่ {name}! นักผจญภัยแถวนี้ต้องมีอาชีพหลักกันทุกคน จะเลือกของเจ้าเลยไหม?',
  'Good. Come back any time!': 'ได้เลย กลับมาหาข้าได้ทุกเมื่อ!',
  // ---------------------------------------------------------------- battle quest panel (objective lines)
  'Walk around': 'เดินไปรอบๆ',
  'Hit the dummy': 'ตีหุ่นฟาง',
  'Use your skill': 'ใช้สกิล',
  'Unleash your ultimate': 'ปล่อยท่าไม้ตาย',
  'Bandits beaten': 'ปราบโจรโพกผ้าเหลือง',
  // ---------------------------------------------------------------- guided first steps (game/guide.js GUIDE_LINES)
  'Psst! Misa keeps books full of heroes. Pick a new friend from the Chronicle of Heroes. I will pay!': 'นี่ๆ! มิสะมีหนังสือที่เต็มไปด้วยฮีโร่นะ เลือกเพื่อนใหม่จากบันทึกวีรชนสักคนสิ ผมจ่ายเอง!',
  'The book pile first! Misa is waiting.': 'ไปกองหนังสือก่อนนะครับ! มิสะรออยู่',
  'Milo is paying? How sweet! Open the Chronicle of Heroes and pick one friend.': 'ไมโลจ่ายให้เหรอ? น่ารักจัง! เปิดบันทึกวีรชนแล้วเลือกเพื่อนมาหนึ่งคนเลย',
  'Put it on my tab!': 'ลงบัญชีผมไว้เลย!',
  'First one first! Open the Chronicle of Heroes.': 'เล่มแรกก่อนนะครับ! เปิดบันทึกวีรชนเลย',
  'Pick your free hero first!': 'เลือกฮีโร่ฟรีของคุณก่อนนะครับ!',
  'Time to try our new team! Press GO! GO!': 'ได้เวลาลองทีมใหม่ของเราแล้ว! กด GO! GO! เลย!',
  'Adventure first, shopping later!': 'ผจญภัยก่อน ช้อปทีหลังนะครับ!',
  'Our team: you, me and {hero}. Ready up!': 'ทีมของเรา: คุณ ผม และ {hero} พร้อมแล้วไปกันเลย!',
  'Normal is the gentlest road. Take it!': 'ระดับ Normal ง่ายที่สุดแล้ว เลือกอันนี้เลยครับ!',
  'Pick the first stage on the map.': 'เลือกด่านแรกบนแผนที่เลยครับ',
  'Clear three stages together!': 'ผ่านสามด่านไปด้วยกันนะ!',
  'Three stages cleared! You are a real adventurer now, {name}!': 'ผ่านสามด่านแล้ว! ตอนนี้คุณเป็นนักผจญภัยตัวจริงแล้วนะ {name}!',
  'Ha! Fine work out there. Bring me your loot, I will make it shine.': 'ฮ่า! ทำได้ดีมาก เอาของที่ได้มาให้ข้า เดี๋ยวข้าทำให้มันเปล่งประกาย',
  'Keep going as far as you like, or head back to camp any time.': 'ไปต่อได้ไกลเท่าที่อยากไปเลย หรือจะกลับแคมป์เมื่อไหร่ก็ได้นะครับ',
  '{hero} joined your team!': '{hero} เข้าร่วมทีมแล้ว!',
  "Go see Misa's books (walk there, press E or L). One hero is on me!": 'ไปดูหนังสือของมิสะกัน (เดินไปแล้วกด E หรือ L) ฮีโร่หนึ่งคนผมเลี้ยงเอง!',
  'Press GO! GO! We clear three stages with {hero}.': 'กด GO! GO! เลย! เราจะผ่านสามด่านไปพร้อมกับ {hero}',
  // ---------------------------------------------------------------- name problems (Milo)
  'Hm? You have to tell me something!': 'หืม? บอกชื่อมาหน่อยสิ!',
  'That is a bit short. At least 2 letters, please!': 'สั้นไปหน่อยนะ อย่างน้อย 2 ตัวอักษร',
  'Whoa, that is long! 14 letters at most.': 'โอ้โห ยาวจัง! ไม่เกิน 14 ตัวอักษรนะ',
  'I cannot write some of those symbols. Letters and numbers only!': 'สัญลักษณ์บางตัวป้าเขียนไม่เป็น ใช้ตัวอักษรกับตัวเลขเถอะ',
  'A name needs some letters in it!': 'ชื่อต้องมีตัวอักษรด้วยสิ!',
  'Was that a sneeze? Try a real name!': 'นั่นจามรึเปล่า? ขอชื่อจริงๆ หน่อย',
  'Whoa! Pip is blushing. Pick a nicer name, please.': 'เฮ้ย! พูดจาแบบนี้ไม่ดีเลย ขอชื่อที่สุภาพกว่านี้หน่อย',
  'Hey, that name is already taken around here. Pick your own!': 'เอ๊ะ ชื่อนี้มีคนใช้แถวนี้แล้ว เลือกชื่อของท่านเองเถอะ',
  'Another adventurer at this camp already uses that name.': 'ชื่อนี้มีนักล่าคนอื่นใช้แล้ว',
  // ---------------------------------------------------------------- CHANGE JOB (game/job_change.js JOB_CHANGE_LINES; Bruno = ข้า / เจ้า, Pip)
  'Want a new path, {name}? Your level stays. Your AP and SK come back to spend again!': 'อยากเปลี่ยนเส้นทางเหรอ {name}? เลเวลของเจ้ายังอยู่ครบ ส่วน AP กับ SK จะคืนให้อัปใหม่หมดเลย!',
  'That is already your job! Change the look for free in the Heroes tent.': 'นั่นก็อาชีพของเจ้าอยู่แล้ว! เปลี่ยนลุคได้ฟรีที่เต็นท์ฮีโร่นะ',
  'You need more Star Tokens for a job change. Come back when you have enough!': 'Star Token ยังไม่พอสำหรับเปลี่ยนอาชีพ สะสมให้ครบแล้วค่อยกลับมานะ!',
  'Your hero is out on an Expedition. Wait until they come home!': 'ฮีโร่ของเจ้ายังออกสำรวจอยู่ รอให้กลับมาถึงแคมป์ก่อนนะ!',
  'Look at you, a brand new {job}! Spend your AP and SK in the Heroes tent.': 'ดูเจ้าสิ {job} คนใหม่เอี่ยม! ไปอัป AP กับ SK ที่เต็นท์ฮีโร่ได้เลย',
  'A new job means a whole new wardrobe. How exciting!': 'อาชีพใหม่ก็ได้ใส่ชุดใหม่ทั้งตู้เลย ตื่นเต้นจัง!',
};
export default DICT;

// templates with {name} / {job}: exact patterns (the name is any text without a line break)
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const rules = [[/^I am (.+), the (Swordman|Thief|Mage|Acolyte|Archer|Merchant)\. Ready for adventure!$/, (m) => `เราคือ ${m[1]} ${JOB_TH[m[2]]} พร้อมออกผจญภัยแล้ว!`],
  [/^Bandits beaten \[(\d+)\/(\d+)\]$/, 'ปราบโจรโพกผ้าเหลืองแล้ว [$1/$2]']].concat(Object.keys(DICT).filter((k) => /\{(name|job|hero)\}/.test(k)).map((k) => {
  const slots = [];
  const re = new RegExp('^' + esc(k).replace(/\\\{(name|job|hero)\\\}/g, (m, s) => { slots.push(s); return s === 'job' ? '(' + Object.keys(JOB_TH).join('|') + ')' : '(.+?)'; }) + '$');
  return [re, (mm) => { let out = DICT[k]; slots.forEach((s, i) => { out = out.replace('{' + s + '}', s === 'job' ? JOB_TH[mm[i + 1]] || mm[i + 1] : mm[i + 1]); }); return out; }];
}));
