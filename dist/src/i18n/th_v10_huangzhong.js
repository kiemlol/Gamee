// Thai for V10 Huang Zhong (heroes.js HEROES.huangzhong): voice, ability callouts, hero card text, camp chatter
// (scenes/hub_npc.js LINES.huangzhong), banter pools + duo scripts (game/banter.js). Huang Zhong = ฮองตง, ข้า / เจ้า (proud old
// general who hates being called old; Mount Dingjun = เขาเตงกุนสัน, Xiahou Yuan = แฮหัวเอี๋ยน, Five Tiger Generals = ห้าทหารเสือ,
// Changsha = เตียงสา). Hero names in UI stay in Latin script; in speech he uses the Thai names.
const DICT = {
  // ---------------------------------------------------------------- voice (heroes.js HEROES.huangzhong.voice)
  'Hmph! A scratch. My own bowstring bites harder than that!': 'ฮึ! แค่รอยขีดข่วน สายธนูของข้ายังบาดแรงกว่านี้อีก!',
  'Dark? My eyes are old, but my arrows still know the way.': 'มืดรึ? ตาข้าแก่แล้วก็จริง แต่ลูกธนูของข้ายังรู้ทางเสมอ',
  'I cannot see the target! No matter. I will hear it.': 'มองไม่เห็นเป้า! ไม่เป็นไร ข้าจะฟังเสียงมันเอา',
  'Rise, banner! Stand tall like an old general!': 'ขึ้นไปเลยธง! ยืนให้สง่าเหมือนขุนพลเฒ่าผู้นี้!',
  'The flag is ours! Not bad for an old man, eh?': 'ธงเป็นของเราแล้ว! ไม่เลวสำหรับคนแก่ใช่ไหมล่ะ?',
  'They took our flag? I will shoot it right back down!': 'มันชิงธงเราไปรึ? ข้าจะยิงมันร่วงกลับมาเดี๋ยวนี้!',
  'Up, youngster! If I can stand, so can you!': 'ลุกขึ้น เจ้าหนุ่ม! ข้ายังยืนไหว เจ้าก็ต้องยืนไหว!',
  'Hah... the bow... is heavier today...': 'ฮะ... คันธนู... วันนี้หนักกว่าปกติ...',
  'One arrow, one foe!': 'ธนูหนึ่งดอก ศัตรูหนึ่งตัว!',
  'Huang Zhong of Shu. Old? Age is just a number. Watch my arrow.': 'ฮองตงแห่งจ๊ก แก่รึ? อายุเป็นแค่ตัวเลข ดูลูกธนูของข้าก็แล้วกัน',
  'Crane feather, find your mark!': 'ขนกระเรียน จงตามหาเป้าของเจ้า!',
  'Rain of Mount Dingjun! Let the arrows fall!': 'ห่าธนูเขาเตงกุนสัน! โปรยลงมาเดี๋ยวนี้!',
  'They said I was too old for war. Then came Mount Dingjun.': 'พวกเขาว่าข้าแก่เกินจะออกรบ แล้วศึกเขาเตงกุนสันก็มาถึง',
  'Age is just a number. My arrows cannot count anyway.': 'อายุเป็นแค่ตัวเลข ยังไงลูกธนูของข้าก็นับเลขไม่เป็นอยู่แล้ว',
  'Xiahou Yuan thought an old man was no threat. He thought wrong.': 'แฮหัวเอี๋ยนคิดว่าคนแก่ไม่น่ากลัว เขาคิดผิด',
  'NEVER TOO OLD': 'ไม่มีคำว่าแก่',
  'LOCKED': 'ล็อกเป้า',
  'RAIN OF MOUNT DINGJUN!': 'ห่าธนูเขาเตงกุนสัน!',
  // ---------------------------------------------------------------- hero card text (heroes.js) - names stay Latin
  'Veteran Bow of Shu': 'ธนูเก๋าแห่งจ๊ก',
  'Ranged DPS / Sniper': 'ดาเมจระยะไกล / พลซุ่มยิง',
  'The white-bearded old master archer of the Five Tiger Generals. People call him too old for war, until he draws his crane-wing bow. At Mount Dingjun, past seventy, he struck down Xiahou Yuan.': 'ยอดนักธนูเฒ่าเคราขาวแห่งห้าทหารเสือ ผู้คนว่าเขาแก่เกินจะออกรบ จนกระทั่งเขาง้างคันธนูปีกกระเรียน ที่เขาเตงกุนสัน ในวัยกว่าเจ็ดสิบ เขาสังหารแฮหัวเอี๋ยนได้',
  'Never Too Old': 'ไม่มีคำว่าแก่',
  '+20% damage while below 50% HP': 'ดาเมจ +20% ขณะ HP ต่ำกว่า 50%',
  'Golden Arrow': 'ศรทองคำ',
  'A strong single arrow shot with a golden streak (920 px): 15 dmg and a small knockback.': 'ยิงธนูทรงพลังหนึ่งดอกพร้อมแสงทองพุ่งตาม (920 px): ดาเมจ 15 และกระแทกถอยเล็กน้อย',
  'Crane-Feather Seeker': 'ศรขนกระเรียนไล่ล่า',
  'Looses a large glowing golden arrow that LOCKS ONTO the foe nearest the aim point (up to 900 px) and curves after it until it hits: 60 dmg to that ONE target only (it flies through everything else) and slows it by 35% for 1.5 s.': 'ปล่อยศรทองเรืองแสงขนาดใหญ่ที่ล็อกเป้าศัตรูที่ใกล้จุดเล็งที่สุด (ไกลสุด 900 px) และเลี้ยวโค้งตามไปจนกว่าจะโดน: ดาเมจ 60 ใส่เป้าหมายเดียวเท่านั้น (ทะลุผ่านตัวอื่นทั้งหมด) และทำให้ช้าลง 35% เป็นเวลา 1.5 วิ.',
  'Rain of Mount Dingjun': 'ห่าธนูเขาเตงกุนสัน',
  'A glowing target circle (r 240) opens at the aim point (up to 760 px away), then 40 glowing golden arrows rain into it over 1.8 s. Each arrow strikes the foes within 70 px of where it lands for 18 dmg; foes outside the circle are never hit.': 'วงเป้าเรืองแสง (r 240) เปิดขึ้นที่จุดเล็ง (ไกลสุด 760 px) แล้วศรทองเรืองแสง 40 ดอกโปรยลงมาในวงภายใน 1.8 วิ. แต่ละดอกสร้างดาเมจ 18 ใส่ศัตรูในรัศมี 70 px จากจุดที่ตก ศัตรูนอกวงจะไม่โดนเลย',
  // ---------------------------------------------------------------- costumes (data/skins.js SKINS.huangzhong)
  'White-Crane Sage (original)': 'ปราชญ์กระเรียนขาว (ต้นฉบับ)',
  // ---------------------------------------------------------------- camp chatter (scenes/hub_npc.js LINES.huangzhong)
  'Guan Yu once called me an old soldier. I called him a young one. Now we are friends.': 'กวนอูเคยเรียกข้าว่าทหารแก่ ข้าเรียกเขาว่าทหารหนุ่ม ตอนนี้เราเป็นสหายกันแล้ว',
  'Every morning: one hundred arrows, one bowl of rice, no complaints.': 'ทุกเช้า: ยิงธนูร้อยดอก กินข้าวหนึ่งชาม ไม่บ่นสักคำ',
  'My beard is white, but my aim is golden.': 'เคราข้าขาวก็จริง แต่ฝีมือยิงของข้าเป็นทองคำ',
  'The young ones run so fast. I let my arrows do the running.': 'พวกหนุ่ม ๆ วิ่งกันเร็วจริง ข้าให้ลูกธนูวิ่งแทนก็พอ',
  'The training dummy has seven arrows in the same hole. Yes, I am showing off.': 'หุ่นฝึกมีลูกธนูเจ็ดดอกปักอยู่ในรูเดียวกัน ใช่ ข้ากำลังอวดอยู่',
  // ---------------------------------------------------------------- banter pools (game/banter.js)
  'A fine room. Good lines of sight.': 'ห้องดีนี่ มองเห็นเป้าได้ชัด',
  'Stretch your legs, youngsters. I will stretch my bowstring.': 'ยืดเส้นยืดสายกันหน่อยเจ้าหนุ่ม ข้าจะยืดสายธนูของข้า',
  'Too slow! My old horse turns faster than that.': 'ช้าไป! ม้าแก่ของข้ายังเลี้ยวเร็วกว่านั้น',
  'Is that all? I have seen fiercer goats.': 'แค่นั้นรึ? ข้าเคยเห็นแพะที่ดุกว่านี้อีก',
  'Too old, they said. Hah!': 'ว่าข้าแก่ใช่ไหม ฮ่า!',
  'Splendid! You fight almost as well as I did at your age!': 'ยอดเยี่ยม! เจ้าสู้เก่งเกือบเท่าข้าตอนอายุเท่าเจ้าเลย!',
  'Well done, youngster!': 'ทำได้ดีมาก เจ้าหนุ่ม!',
  'Hold on! The old general is coming!': 'อดทนไว้! ขุนพลเฒ่ากำลังไป!',
  'Stay down! My arrows will cover you!': 'หมอบไว้! ลูกธนูของข้าจะคุ้มกันเจ้าเอง!',
  'My thanks. These old bones are grateful.': 'ขอบใจ กระดูกเก่า ๆ ของข้าซาบซึ้งนัก',
  'You saved an old man. I will repay you in arrows.': 'เจ้าช่วยชีวิตคนแก่ไว้ ข้าจะตอบแทนเจ้าด้วยลูกธนู',
  'A big one! Even old eyes cannot miss that.': 'ตัวใหญ่! ตาแก่ ๆ ยังไงก็ยิงไม่พลาด',
  'Bigger target, bigger arrow!': 'เป้าใหญ่ขึ้น ธนูก็ใหญ่ขึ้น!',
  'Afraid? At my age, fear is just another old friend.': 'กลัวรึ? อายุปูนนี้ ความกลัวก็เป็นแค่เพื่อนเก่าอีกคน',
  'Stand with me. Nothing scares an old general.': 'ยืนเคียงข้างข้า ไม่มีอะไรทำให้ขุนพลเฒ่ากลัวได้',
  'The flag stands! Like this old general.': 'ธงตั้งตระหง่าน! เหมือนขุนพลเฒ่าผู้นี้',
  'Guard it well! I will shoot whoever comes near.': 'เฝ้าไว้ให้ดี! ใครเข้าใกล้ข้าจะยิงทิ้ง',
  'Victory! Just like Mount Dingjun.': 'ชนะแล้ว! เหมือนศึกเขาเตงกุนสันเลย',
  'Done! Now, where is my tea?': 'เสร็จงาน! เอาล่ะ น้ำชาของข้าอยู่ไหน?',
  // duo scripts
  'Yunchang! Remember Changsha? You spared me, and I spared you.': 'หุนเตี๋ยง! จำศึกเตียงสาได้ไหม? เจ้าไว้ชีวิตข้า ข้าก็ไว้ชีวิตเจ้า',
  'I remember, old general. Your arrow took only the tassel of my helmet.': 'ข้าจำได้ ท่านขุนพลเฒ่า ลูกธนูของท่านเอาไปแค่พู่หมวกของข้า',
  'I could have taken more. I chose not to. Hah!': 'ข้าเอาไปได้มากกว่านั้น แต่ข้าเลือกไม่ทำ ฮ่า!',
  'Zilong! Five Tigers, and I am the oldest tiger.': 'จูล่ง! ห้าทหารเสือ และข้าคือเสือที่แก่ที่สุด',
  'And the one with the sharpest eyes, General Huang.': 'และเป็นเสือที่ตาคมที่สุดด้วย ท่านแม่ทัพฮองตง',
  'Flattery! ...Keep going.': 'ปากหวานนัก! ...ว่าต่อสิ',
};

// ---------------------------------------------------------------- camp chatter with the adventurer's name
const NAMED = {
  '{name}! Back from the field? Good, sit with an old man.': '{name}! กลับจากสนามรบแล้วรึ? ดี มานั่งคุยกับคนแก่หน่อย',
  'Welcome back, {name}. Still in one piece? Hah, like me.': 'ยินดีต้อนรับกลับ {name} ยังครบสามสิบสองดีอยู่รึ? ฮ่า เหมือนข้าเลย',
  '{name}! Draw a bow with me before supper.': '{name}! มาง้างธนูกับข้าก่อนมื้อเย็นสิ',
  'Ah, {name}. My eyes are old, but I saw you coming a mile away.': 'อา {name} ตาข้าแก่ก็จริง แต่ข้าเห็นเจ้ามาแต่ไกลเลย',
  'A fine hunt, {name}! Young and old, side by side.': 'ล่าได้งดงาม {name}! หนุ่มกับแก่ เคียงบ่าเคียงไหล่',
  'Hmph. At Mount Dingjun we waited for the right moment too, {name}. Next time.': 'ฮึ ที่เขาเตงกุนสันเราก็ต้องรอจังหวะเหมือนกัน {name} คราวหน้าเอาใหม่',
};
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const who = (n) => (n === 'friend' ? 'เพื่อน' : n);
export const rules = Object.keys(NAMED).map((en) => [
  new RegExp('^' + esc(en).replace('\\{name\\}', '(.{1,40}?)') + '$'),
  (m) => NAMED[en].replace('{name}', () => who(m[1])),
]);
export default Object.assign(DICT, NAMED);
