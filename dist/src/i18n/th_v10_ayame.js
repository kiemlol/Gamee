// Thai for V10 Ayame (heroes.js HEROES.ayame): voice, ability callouts, hero card text, camp chatter
// (scenes/hub_npc.js LINES.ayame), banter pools + duo scripts (game/banter.js). Ayame = อายาเมะ (calm dry-humoured kunoichi:
// ฉัน / นาย; Sakura = ซากุระ). Hero names in UI stay in Latin script.
const DICT = {
  // ---------------------------------------------------------------- voice + hero card (heroes.js HEROES.ayame)
  'Tch... a scratch. I have had worse from my own kunai.': 'ชิ... แค่รอยข่วน คุไนของฉันเองยังบาดแรงกว่านี้',
  'The dark is my friend. Mostly.': 'ความมืดคือเพื่อนของฉัน ส่วนใหญ่นะ',
  'I cannot see them... but they cannot see me either.': 'ฉันมองไม่เห็นพวกมัน... แต่พวกมันก็มองไม่เห็นฉันเหมือนกัน',
  'Up, banner. Quietly, please.': 'ขึ้นไปเลยธง เงียบ ๆ ด้วยนะ',
  'The flag is ours. Nobody even saw us coming.': 'ธงเป็นของเราแล้ว ไม่มีใครเห็นเรามาเลย',
  'They took the flag? They will regret touching it.': 'พวกมันชิงธงไปเหรอ? เดี๋ยวจะเสียใจที่แตะมัน',
  'Get up. Shinobi do not leave friends behind.': 'ลุกขึ้น นินจาไม่ทิ้งเพื่อนไว้ข้างหลัง',
  'Too slow... this time...': 'ช้าไป... ครั้งนี้...',
  'Ayame. Kunoichi. Do not touch the kunai, they bite.': 'อายาเมะ คุโนะอิจิ อย่าแตะคุไนนะ มันกัด',
  'Taste the venom!': 'ลองชิมพิษซะ!',
  'Venom Cloud! Breathe deep!': 'เมฆพิษ! หายใจลึก ๆ ล่ะ!',
  'Venom Kunoichi': 'คุโนะอิจิพิษ',
  'Melee / Poison DPS': 'ประชิด / ดาเมจพิษ',
  'A quick navy-haired kunoichi in a brown hood and a quilted jacket, with two kunai dipped in her own green venom. Every cut she makes keeps on stinging long after she has gone.': 'คุโนะอิจิผมสีกรมท่าผู้ว่องไว สวมฮู้ดสีน้ำตาลกับเสื้อแจ็กเก็ตบุนวม ถือคุไนสองเล่มที่ชุบพิษสีเขียวของเธอเอง ทุกแผลที่เธอฝากไว้จะแสบต่อไปอีกนานหลังเธอจากไป',
  'Venom Craft': 'ศาสตร์แห่งพิษ',
  'Hits poison: max 5 stacks, 3.5 dmg/s each, 3 s. +5% damage per stack on the target.': 'โจมตีติดพิษ: สูงสุด 5 ชั้น ชั้นละ 3.5 ดาเมจ/วิ. นาน 3 วิ. ทำดาเมจ +5% ต่อชั้นพิษบนเป้าหมาย',
  'Twin Kunai': 'คุไนคู่',
  'Two quick kunai stabs (100°, 108 px): 6 dmg each, every hit adds a poison stack.': 'แทงคุไนเร็ว ๆ สองครั้ง (100°, 108 px): ดาเมจ 6 ต่อครั้ง ทุกครั้งเพิ่มพิษหนึ่งชั้น',
  'Toxic Kunai': 'คุไนพิษ',
  'Throws a fan of 5 poisoned kunai (520 px): 16 dmg and 2 poison stacks per hit.': 'ปาคุไนอาบพิษ 5 เล่มเป็นรูปพัด (520 px): ดาเมจ 16 และพิษ 2 ชั้นต่อครั้ง',
  'Venom Cloud': 'เมฆพิษ',
  'A poison cloud (r 200) for 4 s: 7 dmg every 0.5 s and max poison. Then every poisoned foe inside bursts: 10 dmg per stack.': 'เมฆพิษ (r 200) นาน 4 วิ.: ดาเมจ 7 ทุก 0.5 วิ. และพิษเต็มชั้น จากนั้นศัตรูที่ติดพิษในวงจะระเบิด: ดาเมจ 10 ต่อชั้นพิษ',
  'VENOM CLOUD!': 'เมฆพิษ!',
  'POISON BURST!': 'พิษระเบิด!',
  // ---------------------------------------------------------------- camp chatter (scenes/hub_npc.js LINES.ayame)
  'I brew my venom by the fire. Do not drink from the green cup.': 'ฉันต้มพิษข้างกองไฟ อย่าดื่มจากถ้วยสีเขียวนะ',
  'A good kunoichi is never seen. A great one is never late for dinner.': 'คุโนะอิจิที่ดีจะไม่มีใครเห็น คุโนะอิจิที่เก่งจะไม่มาสายมื้อเย็น',
  'My hood keeps the rain off. And the hair out of my eyes. Mostly the hair.': 'ฮู้ดของฉันกันฝน แล้วก็กันผมไม่ให้ปิดตา ส่วนใหญ่กันผมนะ',
  'Two kunai. One for the monster, one for spreading butter.': 'คุไนสองเล่ม เล่มนึงไว้แทงมอนสเตอร์ อีกเล่มไว้ทาเนย',
  'The knee patches are real. I fall off a lot of roofs.': 'แผ่นปะเข่าของจริงนะ ฉันตกหลังคาบ่อย',
  'Green mist is pretty, but do not stand in it. Ever.': 'หมอกเขียวน่ะสวยดี แต่อย่าไปยืนในนั้นเด็ดขาด',
  'I tested my poison on a training dummy. It looks sick now.': 'ฉันลองพิษกับหุ่นฝึก ตอนนี้มันดูป่วย ๆ',
  'Shh. If you are quiet, you can hear the fire crackle.': 'ชู่ว ถ้าเงียบ ๆ จะได้ยินเสียงไฟปะทุ',
  // ---------------------------------------------------------------- banter pools (game/banter.js)
  'Quiet. Good. I like quiet rooms.': 'เงียบดี ฉันชอบห้องที่เงียบ ๆ',
  'Something smells like a trap. Or soup.': 'มีกลิ่นเหมือนกับดัก หรือไม่ก็ซุป',
  'Too slow. You are already poisoned.': 'ช้าไปแล้ว นายโดนพิษไปตั้งแต่เมื่อกี้',
  'Did you feel that? You will.': 'รู้สึกไหม? เดี๋ยวก็รู้สึก',
  'Poisoned.': 'โดนพิษแล้ว',
  'Sweet dreams.': 'ฝันดีนะ',
  'Clean cut. I approve.': 'ฟันสวย ฉันให้ผ่าน',
  'Nice. Even I did not see that coming.': 'เยี่ยม ขนาดฉันยังมองไม่ทันเลย',
  'Hold on! I am coming from the shadows!': 'อดทนไว้! ฉันกำลังไปจากเงามืด!',
  'Stay down, I will cover you!': 'หมอบไว้ ฉันคุ้มกันเอง!',
  'Thanks. I owe you one antidote.': 'ขอบใจ ฉันติดยาแก้พิษนายหนึ่งขวด',
  'You saved me. I will not forget it.': 'นายช่วยฉันไว้ ฉันจะไม่ลืม',
  'A big one. Big ones take longer to poison.': 'ตัวใหญ่ ตัวใหญ่ต้องใช้เวลาวางยานานหน่อย',
  'Every giant has a soft spot. I will find it.': 'ยักษ์ทุกตัวมีจุดอ่อน ฉันจะหามันให้เจอ',
  'Fear is just a shadow. I live in shadows.': 'ความกลัวก็แค่เงา และฉันอยู่ในเงามืด',
  'Breathe slow. Strike fast.': 'หายใจช้า ๆ แล้วโจมตีให้เร็ว',
  'Flag up. I will watch it from the shadows.': 'ธงขึ้นแล้ว ฉันจะเฝ้ามันจากเงามืด',
  'Nobody touches it. I mean it.': 'ห้ามใครแตะ ฉันพูดจริง',
  'Clear. Nobody even saw us.': 'เคลียร์แล้ว ไม่มีใครเห็นเราเลย',
  'Done. Time to clean my kunai.': 'เสร็จงาน ได้เวลาเช็ดคุไนแล้ว',
  // duo scripts
  'Sakura. You strike twice, I strike once and wait.': 'ซากุระ เธอฟันสองครั้ง ฉันฟันครั้งเดียวแล้วรอ',
  'Waiting is slow.': 'การรอมันช้า',
  'Poison is patient. So am I.': 'พิษมันอดทน ฉันก็เหมือนกัน',
  'Ayame! My poison cards and your kunai, a perfect trick!': 'อายาเมะ! ไพ่พิษของฉันกับคุไนของเธอ กลมายสมบูรณ์แบบ!',
  'Your cards are loud. My poison is quiet.': 'ไพ่ของนายเสียงดัง พิษของฉันเงียบ',
  'Loud AND quiet? That is a great show!': 'ทั้งดังทั้งเงียบเหรอ? นั่นแหละโชว์ชั้นยอด!',
};

// ---------------------------------------------------------------- camp chatter with the adventurer's name
const NAMED = {
  '{name}. You are back. I knew before you walked in.': '{name} กลับมาแล้วเหรอ ฉันรู้ตั้งแต่ก่อนนายเดินเข้ามา',
  'Welcome back, {name}. Nobody followed you. I checked.': 'ยินดีต้อนรับกลับ {name} ไม่มีใครตามนายมา ฉันเช็คแล้ว',
  '{name}! Want to see a new kunai trick?': '{name}! อยากดูท่าคุไนใหม่ไหม?',
  'Ah, {name}. Sit. Not on the green cushion.': 'อา {name} นั่งสิ แต่ไม่ใช่บนเบาะสีเขียวนะ',
  'Quick and quiet, {name}. Well done.': 'เร็วและเงียบ {name} ทำได้ดีมาก',
  'We will strike again, {name}. Patience.': 'เราจะโจมตีอีกครั้ง {name} ใจเย็น ๆ',
};
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const who = (n) => (n === 'friend' ? 'เพื่อน' : n);
export const rules = Object.keys(NAMED).map((en) => [
  new RegExp('^' + esc(en).replace('\\{name\\}', '(.{1,40}?)') + '$'),
  (m) => NAMED[en].replace('{name}', () => who(m[1])),
]);
export default Object.assign(DICT, NAMED);
