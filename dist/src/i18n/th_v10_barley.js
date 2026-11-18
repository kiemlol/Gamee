// Thai for V10 Barley (heroes.js HEROES.barley) + Kuri: voice, ability callouts, hero card text, camp chatter
// (scenes/hub_npc.js LINES.barley), banter pools + duo scripts (game/banter.js). Barley = บาร์ลีย์ (sunny farm boy:
// ฉัน / นาย; shiba Kuri = คุริ, Milo = ไมโล, Brynn = บริน). Hero names in UI stay in Latin script.
const DICT = {
  // ---------------------------------------------------------------- codex (scenes/codex_pages.js hero page)
  'Hero companion: Kuri': 'คู่หูฮีโร่: คุริ',
  'Loyal Shiba': 'ชิบะผู้ซื่อสัตย์',
  'Kuri follows Barley everywhere, bites the monsters next to him and takes a quarter of every hit on Barley into his own HP.': 'คุริตามบาร์ลีย์ไปทุกที่ กัดมอนสเตอร์ที่อยู่ข้าง ๆ เขา และรับดาเมจแทนหนึ่งในสี่ของทุกการโจมตีที่บาร์ลีย์โดนเข้าตัวเอง',
  'Knocked out, Kuri gets back up after a short nap. Kuri is not a pet: Barley can still take one of your pets along.': 'ถ้าหมดแรง คุริจะลุกขึ้นมาใหม่หลังงีบสั้น ๆ คุริไม่ใช่สัตว์เลี้ยง บาร์ลีย์ยังพาสัตว์เลี้ยงของคุณไปด้วยได้',
  // ---------------------------------------------------------------- voice + hero card (heroes.js HEROES.barley)
  'Ouch! Even my apples are bruised now.': 'โอ๊ย! ขนาดแอปเปิลของฉันยังช้ำเลย',
  'So dark... Kuri, stay close. Good boy.': 'มืดจัง... คุริ อยู่ใกล้ ๆ นะ เด็กดี',
  'I cannot see! Kuri, sniff them out!': 'มองไม่เห็นเลย! คุริ ดมหาพวกมันที!',
  'Up you go, banner! Like a fresh sprout!': 'ขึ้นไปเลยธง! เหมือนต้นกล้าแตกยอด!',
  'The flag is ours! Fresh from the field!': 'ธงเป็นของเราแล้ว! สด ๆ จากไร่!',
  'Hey! That flag was not for sale!': 'เฮ้! ธงนั่นไม่ได้มีไว้ขายนะ!',
  'Here, eat an apple. You will feel better!': 'นี่ กินแอปเปิลสิ เดี๋ยวก็ดีขึ้น!',
  'Kuri... guard the basket...': 'คุริ... เฝ้าตะกร้าไว้...',
  'Barley, harvest peddler. Want an apple? And this is Kuri. Say hi, Kuri!': 'บาร์ลีย์ พ่อค้าผลผลิต เอาแอปเปิลไหม? แล้วนี่คือคุริ ทักทายสิคุริ!',
  'Smash!': 'ทุบ!',
  'Harvest time! Eat up, everyone!': 'ได้เวลาเก็บเกี่ยว! กินกันให้อิ่มนะทุกคน!',
  'Harvest Peddler': 'พ่อค้าผลผลิต',
  'Melee / Support Healer': 'ประชิด / ซัพพอร์ตฮีล',
  'A cheerful farm boy in a straw hat who sells the best apples in the valley, carries them in a wicker basket and defends them with a spiked mace. His shiba Kuri never leaves his side.': 'เด็กหนุ่มชาวไร่ร่าเริงในหมวกฟาง ผู้ขายแอปเปิลที่อร่อยที่สุดในหุบเขา แบกมันไว้ในตะกร้าหวายและปกป้องด้วยกระบองหนาม สุนัขชิบะของเขาชื่อคุริไม่เคยห่างจากเขาเลย',
  'Loyal Kuri': 'คุริผู้ซื่อสัตย์',
  'Kuri the shiba bites foes near Barley and takes 25% of the damage he takes. Knocked out, Kuri is back in 10 s.': 'คุริสุนัขชิบะกัดศัตรูที่อยู่ใกล้บาร์ลีย์ และรับดาเมจแทน 25% ของที่เขาโดน ถ้าคุริหมดแรงจะกลับมาใน 10 วิ.',
  'Mace Swing': 'เหวี่ยงกระบอง',
  'A heavy spiked-mace swing in front (110°, 118 px): 15 dmg and knockback.': 'เหวี่ยงกระบองหนามหนัก ๆ ไปข้างหน้า (110°, 118 px): ดาเมจ 15 และกระแทกถอย',
  'Mace Smash': 'พุ่งทุบกระบอง',
  'Dashes 180 px and slams the mace down: 30 dmg in a 110 px circle and a 1 s stun.': 'พุ่งไป 180 px แล้วทุบกระบองลงพื้น: ดาเมจ 30 ในวง 110 px และสตัน 1 วิ.',
  'Harvest Feast': 'งานเลี้ยงเก็บเกี่ยว',
  'Tosses his basket: 8 glowing fruits land in a circle (r 200). For 5 s allies inside heal 4% max HP/s. Each fruit picked up heals 8%.': 'โยนตะกร้า: ผลไม้เรืองแสง 8 ลูกตกลงในวง (r 200) เป็นเวลา 5 วิ. พันธมิตรในวงฟื้น HP 4% ต่อวินาที เก็บผลไม้แต่ละลูกฟื้น 8%',
  'HARVEST FEAST!': 'งานเลี้ยงเก็บเกี่ยว!',
  'KURI DOWN': 'คุริหมดแรง',
  'WOOF!': 'โฮ่ง!',
  // ---------------------------------------------------------------- camp chatter (scenes/hub_npc.js LINES.barley)
  'Kuri ate three carrots today. He says he did not.': 'วันนี้คุริกินแครอทไปสามหัว เขาบอกว่าเปล่า',
  'An apple a day keeps the monsters away. Mostly because I hit them with the mace.': 'แอปเปิลวันละลูกไล่มอนสเตอร์ได้ ส่วนใหญ่เพราะฉันฟาดมันด้วยกระบองนะ',
  'Fresh fruit! Half price for heroes! ...Full price for goblins.': 'ผลไม้สด! ฮีโร่ลดครึ่งราคา! ...ก็อบลินราคาเต็ม',
  'My straw hat came from my grandpa. The red band is new.': 'หมวกฟางใบนี้ได้มาจากคุณปู่ ส่วนแถบสีแดงเพิ่งเปลี่ยนใหม่',
  'The mace? It is for cracking walnuts. And goblins.': 'กระบองเหรอ? เอาไว้ทุบวอลนัท แล้วก็ก็อบลิน',
  'Kuri guards the basket at night. He also eats from it at night.': 'คุริเฝ้าตะกร้าตอนกลางคืน แล้วก็แอบกินจากมันตอนกลางคืนด้วย',
  'If you are hungry, just ask. I always carry too many apples.': 'ถ้าหิวก็บอกได้เลยนะ ฉันพกแอปเปิลมาเกินทุกที',
  'Kuri! Sit! ...Good boy. ...No, that was not a carrot, that was my glove.': 'คุริ! นั่ง! ...เด็กดี ...ไม่ นั่นไม่ใช่แครอท นั่นถุงมือฉัน',
  // ---------------------------------------------------------------- banter pools (game/banter.js)
  'Kuri, sniff around. Anything tasty?': 'คุริ ลองดมดูซิ มีอะไรน่ากินไหม?',
  'This room would grow great pumpkins.': 'ห้องนี้ปลูกฟักทองได้งามแน่เลย',
  'You look like a rotten turnip!': 'หน้าตาแกเหมือนหัวผักกาดเน่าเลย!',
  'Kuri bites harder than you!': 'คุริยังกัดแรงกว่าแกอีก!',
  'Harvested!': 'เก็บเกี่ยวแล้ว!',
  'Into the compost!': 'ไปเป็นปุ๋ยซะ!',
  'Nice! Have an apple!': 'เยี่ยม! เอาแอปเปิลไปลูกนึง!',
  'Great swing! Kuri approves!': 'ฟาดได้สวย! คุริให้ผ่าน!',
  'Hold on! Fruit is coming!': 'อดทนไว้! ผลไม้กำลังไป!',
  'Kuri, go help them!': 'คุริ ไปช่วยพวกเขาเร็ว!',
  'Thanks! Free carrots for a week!': 'ขอบใจ! แครอทฟรีหนึ่งอาทิตย์เลย!',
  'You saved me! Kuri says woof.': 'นายช่วยฉันไว้! คุริบอกว่าโฮ่ง',
  'That one is bigger than a prize pumpkin!': 'ตัวนั้นใหญ่กว่าฟักทองประกวดอีก!',
  'Big one! Kuri, stay behind me!': 'ตัวใหญ่! คุริ อยู่ข้างหลังฉันนะ!',
  'Scared? Eat an apple. It helps.': 'กลัวเหรอ? กินแอปเปิลสิ ช่วยได้นะ',
  'Kuri is not afraid, so I am not either!': 'คุริไม่กลัว ฉันก็ไม่กลัวเหมือนกัน!',
  'Flag up! Like a scarecrow, but braver!': 'ธงขึ้นแล้ว! เหมือนหุ่นไล่กาแต่กล้ากว่า!',
  'Kuri will guard it. Good boy!': 'คุริจะเฝ้ามันเอง เด็กดี!',
  'All clear! Snack time!': 'เคลียร์หมด! ได้เวลาของว่างแล้ว!',
  'A good harvest today!': 'วันนี้เก็บเกี่ยวได้งาม!',
  // duo scripts
  'Milo! Want to sell my apples at your stall?': 'ไมโล! อยากเอาแอปเปิลฉันไปขายที่แผงนายไหม?',
  'Only if Kuri stops eating my samples.': 'ได้ ถ้าคุริเลิกกินของตัวอย่างของฉัน',
  'Kuri, did you hear that? ...He did not.': 'คุริ ได้ยินไหม? ...ไม่ได้ยินเลยแฮะ',
  'Barley! Can Kuri join the squire drills?': 'บาร์ลีย์! ให้คุริมาฝึกกับอัศวินฝึกหัดได้ไหม?',
  'He can, but he will only do the running part.': 'ได้สิ แต่เขาจะทำแค่ท่าวิ่งนะ',
  'Then he is already better than me at it!': 'งั้นเขาก็เก่งกว่าฉันแล้วล่ะ!',
};

// ---------------------------------------------------------------- camp chatter with the adventurer's name
const NAMED = {
  '{name}! Back from the field? Have an apple!': '{name}! กลับจากสนามแล้วเหรอ? เอาแอปเปิลไปลูกนึงสิ!',
  'Welcome back, {name}. Kuri missed you. Look at his tail!': 'ยินดีต้อนรับกลับ {name} คุริคิดถึงนายนะ ดูหางเขาสิ!',
  '{name}! Help me sort the carrots before dinner?': '{name}! ช่วยฉันคัดแครอทก่อนมื้อเย็นได้ไหม?',
  'Ah, {name}. Careful, Kuri is guarding the basket.': 'อา {name} ระวังนะ คุริกำลังเฝ้าตะกร้าอยู่',
  'A great harvest, {name}! Fruit for everyone!': 'เก็บเกี่ยวได้งดงาม {name}! ผลไม้สำหรับทุกคน!',
  'Bad weather happens, {name}. We plant again tomorrow.': 'อากาศไม่ดีก็มีบ้าง {name} พรุ่งนี้เราปลูกกันใหม่',
};
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const who = (n) => (n === 'friend' ? 'เพื่อน' : n);
export const rules = Object.keys(NAMED).map((en) => [
  new RegExp('^' + esc(en).replace('\\{name\\}', '(.{1,40}?)') + '$'),
  (m) => NAMED[en].replace('{name}', () => who(m[1])),
]);
export default Object.assign(DICT, NAMED);
