// Thai for V10 Pang Tong (heroes.js HEROES.pangtong): voice, ability callouts, hero card text, camp chatter
// (scenes/hub_npc.js LINES.pangtong), banter pools + duo scripts (game/banter.js). Pang Tong = บังทอง, ข้า / เจ้า (scruffy,
// witty, cheeky hermit-strategist; title Young Phoenix = หงส์ดรุณ, rival-friend of Zhuge Liang = ขงเบ้ง; Fallen Phoenix
// Slope = เนินหงส์ตก). Hero names in UI stay in Latin script; he calls himself บังทอง when he speaks.
const DICT = {
  // ---------------------------------------------------------------- voice (heroes.js HEROES.pangtong.voice)
  'Ow. Even a phoenix loses a few feathers... someone patch me up?': 'โอ๊ย หงส์ก็ขนร่วงได้เหมือนกันนะ... ใครช่วยปะแผลให้ข้าที?',
  'Dark, eh? Good. Nobody can see how messy my hair is.': 'มืดรึ? ดีเลย จะได้ไม่มีใครเห็นว่าผมข้ายุ่งแค่ไหน',
  'I cannot see a thing! Is this a stratagem? It had better not be mine.': 'มองไม่เห็นอะไรเลย! นี่กลอุบายรึ? อย่าบอกนะว่าเป็นของข้าเอง',
  'Up you go, banner. Stand straighter than I do.': 'ขึ้นไปเลยธง ยืนให้ตรงกว่าข้าหน่อยนะ',
  'The flag is ours. Told you my plan was better than it looked.': 'ธงเป็นของเราแล้ว บอกแล้วว่าแผนข้าดีกว่าที่เห็น',
  'They took the flag? Fine. Now they have to guard it. Ha.': 'มันชิงธงไปรึ? ก็ได้ ทีนี้มันต้องเฝ้าธงเองแล้ว ฮ่า',
  'Up, up! Nobody falls on my watch. I have seen enough falling.': 'ลุก ๆ ! ไม่มีใครล้มตอนข้าเฝ้าอยู่หรอก ข้าเห็นการล่วงหล่นมาพอแล้ว',
  'Fallen Phoenix Slope... I knew that name was bad luck...': 'เนินหงส์ตก... ข้ารู้อยู่แล้วว่าชื่อนั้นมันอัปมงคล...',
  'Chained and done.': 'ล่ามโซ่ เสร็จงาน',
  'Pang Tong, the Young Phoenix. Yes, I look like a haystack. My plans do not.': 'บังทอง หงส์ดรุณ ใช่ ข้าดูเหมือนกองฟาง แต่แผนของข้าไม่ใช่',
  'Chain them all together!': 'ล่ามโซ่พวกมันไว้ด้วยกันให้หมด!',
  'Phoenix, set the sky on fire! Ember Storm!': 'หงส์เพลิง จงเผาฟ้าให้ลุกโชน! พายุถ่านเพลิง!',
  'Ha! A phoenix rises from the ashes!': 'ฮ่า! หงส์ย่อมคืนชีพจากเถ้าถ่าน!',
  'People judge me by my face. Then they hear my plan and stop laughing.': 'คนชอบตัดสินข้าจากหน้าตา แต่พอได้ฟังแผนของข้าก็หยุดหัวเราะกันหมด',
  'Kongming has his east wind. I have embers. Mine are warmer.': 'ขงเบ้งมีลมตะวันออก ข้ามีถ่านเพลิง ของข้าอุ่นกว่า',
  'Master Sima Hui called us the Sleeping Dragon and the Young Phoenix. The dragon got the better hat.': 'อาจารย์สุมาเต๊กโชเรียกเราว่ามังกรหลับกับหงส์ดรุณ เจ้ามังกรได้หมวกที่ดีกว่าไป',
  'REBIRTH': 'คืนชีพ',
  'ROOTED': 'ถูกตรึง',
  'EMBER STORM!': 'พายุถ่านเพลิง!',
  // ---------------------------------------------------------------- hero card text (heroes.js) - names stay Latin
  'Young Phoenix': 'หงส์ดรุณ',
  'The scruffy hermit-strategist from Mount Lumen with a straw cape and a crooked phoenix staff. People laugh at his messy looks until they hear his plans. Zhuge Liang is the Sleeping Dragon; he is the Young Phoenix.': 'กุนซือฤๅษีมอซอจากเขาลู่ซาน สวมเสื้อคลุมฟางและถือไม้เท้าหงส์คดงอ ผู้คนหัวเราะเยาะรูปลักษณ์ยุ่งเหยิงของเขา จนกระทั่งได้ฟังแผนการ Zhuge Liang คือมังกรหลับ ส่วนเขาคือหงส์ดรุณ',
  'Phoenix Rebirth': 'หงส์คืนชีพ',
  'Once per room, a blow that would take him down instead lets him rise from the flames with 30% HP (1.5 s untouchable)': 'ห้องละครั้ง เมื่อโดนโจมตีที่จะทำให้ล้ม เขาจะลุกขึ้นจากเปลวเพลิงพร้อม HP 30% แทน (ไม่โดนโจมตี 1.5 วิ.)',
  'Phoenix Ember': 'ลูกไฟหงส์',
  'The phoenix staff spits a glowing ember orb (760 px): 12 dmg, and it bursts on impact for 50% splash in 70 px.': 'ไม้เท้าหงส์พ่นลูกไฟเรืองแสง (760 px): ดาเมจ 12 และแตกกระจายเมื่อโดนเป้า ดาเมจกระเซ็น 50% ในรัศมี 70 px',
  'Chain-Link Stratagem': 'กลยุทธ์ล่ามโซ่',
  'A glowing rune circle opens at the aim point (r 220, up to 640 px away) and luminous chains shoot out of it and wrap EVERY monster inside: 26 dmg and ROOTED for 2 s (cannot move; bosses shorter). The chains stay, linking every rooted foe to the circle.': 'วงอักขระเรืองแสงเปิดขึ้นที่จุดเล็ง (r 220, ไกลสุด 640 px) โซ่แสงพุ่งออกมารัดมอนสเตอร์ทุกตัวในวง: ดาเมจ 26 และตรึงอยู่กับที่ 2 วิ. (เดินไม่ได้ บอสโดนสั้นลง) โซ่ยังคงล่ามศัตรูที่ถูกตรึงทุกตัวไว้กับวง',
  'Ember Storm': 'พายุถ่านเพลิง',
  'Turns the sky into an EMBER STORM for 20 s: glowing embers and ash rain over the whole room. Every 2 s the embers burn EVERY monster for 50% of his M.ATK (ignores DEF / M.DEF). Only one storm can rule the sky: it ends Zhuge Liang\'s east wind (and his wind ends it). Casting again refreshes it.': 'เปลี่ยนท้องฟ้าเป็นพายุถ่านเพลิง 20 วิ.: ถ่านไฟเรืองแสงและขี้เถ้าโปรยลงทั่วทั้งห้อง ทุก 2 วิ. ถ่านเพลิงเผามอนสเตอร์ทุกตัว ดาเมจ 50% ของ M.ATK (ไม่สนใจ DEF / M.DEF) ท้องฟ้ามีพายุได้เพียงหนึ่งเดียว: พายุนี้จะหยุดลมตะวันออกของ Zhuge Liang (และลมของเขาก็หยุดพายุนี้) ใช้ซ้ำจะรีเซ็ตเวลาพายุ',
  // ---------------------------------------------------------------- costumes (data/skins.js SKINS.pangtong)
  'Mount Lumen Hermit (original)': 'ฤๅษีเขาลู่ซาน (ต้นฉบับ)',
  // ---------------------------------------------------------------- camp chatter (scenes/hub_npc.js LINES.pangtong)
  'I once drank for a hundred days and cleared every case in half a day. Do not tell Liu Bei.': 'ข้าเคยดื่มเหล้าร้อยวัน แล้วตัดสินคดีหมดในครึ่งวัน อย่าไปบอก Liu Bei นะ',
  'Chains are a strategy. Tie the enemy together and they trip over each other.': 'โซ่ก็คือกลยุทธ์ ผูกศัตรูไว้ด้วยกัน เดี๋ยวมันก็สะดุดกันเอง',
  'There is a slope somewhere called Fallen Phoenix. I plan to never visit it.': 'มีเนินที่ไหนสักแห่งชื่อเนินหงส์ตก ข้าวางแผนไว้แล้วว่าจะไม่ไปเด็ดขาด',
  'This straw cape keeps the rain off. Mostly it keeps the birds off.': 'เสื้อคลุมฟางนี่กันฝนได้ แต่ส่วนใหญ่กันนกมากกว่า',
  'The training dummy asked for a rematch. I chained it to the fence.': 'หุ่นฝึกขอแก้มือ ข้าเลยล่ามโซ่มันไว้กับรั้ว',
  // ---------------------------------------------------------------- banter pools (game/banter.js)
  'Nice room. Needs more fire. Everything needs more fire.': 'ห้องสวยดี แต่ไฟน้อยไปหน่อย ทุกอย่างต้องการไฟเพิ่ม',
  'Kongming would have a plan by now. I have three. Two are about lunch.': 'ป่านนี้ขงเบ้งคงมีแผนแล้ว ข้ามีตั้งสามแผน สองแผนเป็นเรื่องมื้อกลางวัน',
  'You fight like Kongming plays chess: slowly and smugly.': 'เจ้าสู้เหมือนขงเบ้งเล่นหมากรุก: ช้าและทำหน้าภูมิใจ',
  'Bold move. Wrong, but bold.': 'ใจกล้าดี ผิด แต่ใจกล้า',
  'Burnt to a crisp. Sorry. Not sorry.': 'ไหม้เกรียมเลย ขอโทษนะ ...ไม่หรอก',
  'Ha! Even I could not have planned that better. Well, I could.': 'ฮ่า! ข้ายังวางแผนให้ดีกว่านั้นไม่ได้เลย ...ก็ได้แหละ',
  'Lovely work, friend!': 'ฝีมือเยี่ยมมากสหาย!',
  'Hold on! The phoenix is coming!': 'อดทนไว้! หงส์กำลังมา!',
  'Stay put! I will chain them before they reach you!': 'อยู่ตรงนั้น! ข้าจะล่ามโซ่พวกมันก่อนถึงตัวเจ้า!',
  'Thanks. I owe you one. Phoenix rules: I always pay back.': 'ขอบใจ ข้าติดหนี้เจ้าหนึ่งครั้ง กฎของหงส์: ข้าใช้หนี้เสมอ',
  'You pulled me out of the fire. Funny, usually I start it.': 'เจ้าดึงข้าออกจากกองไฟ ตลกดี ปกติข้าเป็นคนจุดไฟเอง',
  'A big one! Bigger target for my chains.': 'ตัวใหญ่! เป้าใหญ่ขึ้นสำหรับโซ่ของข้า',
  'Chain its legs, burn the rest. Simple plan.': 'ล่ามขามันไว้ แล้วเผาที่เหลือ แผนง่าย ๆ',
  'Scared? Me too. Let us be scared and win anyway.': 'กลัวรึ? ข้าก็กลัว งั้นกลัวไปด้วยแล้วชนะไปด้วยกันเถอะ',
  'Fear is just a fire you have not lit yet.': 'ความกลัวก็แค่กองไฟที่เจ้ายังไม่ได้จุด',
  'The flag stands! Straighter than my hair.': 'ธงตั้งตระหง่าน! ตรงกว่าผมข้าอีก',
  'Good! Now chain anyone who comes near it.': 'ดี! ทีนี้ใครเข้าใกล้ธงก็ล่ามโซ่มันซะ',
  'Victory! Kongming owes me tea.': 'ชนะแล้ว! ขงเบ้งติดน้ำชาข้าหนึ่งถ้วย',
  'Done. The phoenix takes a nap now.': 'เสร็จแล้ว หงส์ขอไปงีบก่อนนะ',
  // duo scripts
  'Kongming! Your wind or my embers: which one wins the sky?': 'ขงเบ้ง! ลมของเจ้ากับถ่านเพลิงของข้า ใครจะครองฟ้า?',
  'The sky is not a contest, Shiyuan.': 'ท้องฟ้าไม่ใช่สนามประลองนะ บังทอง',
  'Says the man who calls the east wind every chance he gets.': 'พูดเหมือนคนที่เรียกลมตะวันออกทุกครั้งที่มีโอกาสเลยนะ',
  'Shiyuan, your hair... did you sleep in a haystack?': 'บังทอง ผมเจ้า... ไปนอนในกองฟางมารึ?',
  'I did, my lord. It was a very strategic haystack.': 'ใช่แล้วนายท่าน เป็นกองฟางที่มีกลยุทธ์มากเลยล่ะ',
  'Then I trust the haystack.': 'เช่นนั้นข้าก็ไว้ใจกองฟางนั้น',
};

// ---------------------------------------------------------------- camp chatter with the adventurer's name
const NAMED = {
  '{name}! Back already? Good, my plan needed someone sensible.': '{name}! กลับมาแล้วรึ? ดีเลย แผนของข้าต้องการคนมีเหตุผลสักคน',
  'Ah, {name}. Sit. Ignore the hair, listen to the plan.': 'อา {name} นั่งก่อน อย่าสนใจผมข้า ฟังแผนดีกว่า',
  '{name}! The phoenix says hello. I am the phoenix.': '{name}! หงส์ฝากทักทาย ข้านี่แหละหงส์',
  'Welcome back, {name}. Kongming bet you would be late. I won.': 'ยินดีต้อนรับกลับ {name} ขงเบ้งพนันว่าเจ้าจะมาสาย ข้าชนะพนัน',
  'Chained, burned, done. Nice work, {name}!': 'ล่ามโซ่ เผา เสร็จ ฝีมือดีมาก {name}!',
  'Phoenixes rise again, {name}. So do we.': 'หงส์ย่อมลุกขึ้นใหม่เสมอ {name} พวกเราก็เช่นกัน',
};
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const who = (n) => (n === 'friend' ? 'เพื่อน' : n);
export const rules = Object.keys(NAMED).map((en) => [
  new RegExp('^' + esc(en).replace('\\{name\\}', '(.{1,40}?)') + '$'),
  (m) => NAMED[en].replace('{name}', () => who(m[1])),
]);
export default Object.assign(DICT, NAMED);
