// Thai for LADY MI บิฮูหยิน (heroes.js HEROES.ladymi, C091, 2026-10-31): hero card, voice, camp chatter.
// Kit (abilities_ladymi.js): Moon Pebble / Stone Dance (spinning rocks, STUN 3 s once) / Petrify (stone crystals, STUN 5 s), trait Heart of Stone;
// skill looks a/b/c + ult designs a/b/c.
// Keys = the exact English strings. ข้า / ท่าน (gentle, warm, brave lady).
const DICT = {
  'Lady Mi': 'บิฮูหยิน',
  'Moon-Rabbit Lady': 'นางกระต่ายจันทรา',
  "Liu Bei's gentle and loyal wife, sister of Mi Zhu. At Changban she gave the baby A Dou to Zhao Yun so they could escape. Warm as a fur cloak, brave as a winter moon, she fights with moon magic through her rabbit staff.":
    'ภรรยาผู้อ่อนโยนและซื่อสัตย์ของเล่าปี่ น้องสาวของบิต๊ก ที่เตียงปันนางมอบอาเต๊าให้จูล่งพาหนีไปจนรอด อบอุ่นดั่งเสื้อขนสัตว์ กล้าหาญดั่งจันทร์ฤดูหนาว นางต่อสู้ด้วยเวทจันทราผ่านไม้เท้ากระต่ายของนาง',
  'Ranged Magic / Earth Control': 'เวทระยะไกล / ควบคุมด้วยพลังหิน',
  // ---------------------------------------------------------------- kit
  'Heart of Stone': 'หัวใจศิลา',
  'Her Moon Pebbles deal 25% more damage to stunned foes.': 'หินจันทราของนางทำดาเมจแรงขึ้น 25% ใส่ศัตรูที่ติดสตั้น',
  'Moon Pebble': 'หินจันทรา',
  'A small glowing moonstone pebble from the staff (760 px): 12 magic dmg.': 'ก้อนหินจันทราเรืองแสงเล็กๆ จากไม้เท้า (760 px): ดาเมจเวท 12',
  'Stone Dance': 'ระบำศิลา',
  'Rocks rise from the ground at the aim (700 px) and spin around that spot (r 170) for 4 s: every 0.5 s each foe inside takes 7 magic dmg. The first hit STUNS a foe for 3 s (once per cast, bosses shorter).':
    'ก้อนหินผุดขึ้นจากพื้นตรงจุดเล็ง (700 px) แล้วหมุนวนรอบจุดนั้น (รัศมี 170) นาน 4 วิ: ทุก 0.5 วิ ศัตรูในวงโดนดาเมจเวท 7 หินที่กระแทกโดนครั้งแรกทำให้สตั้น 3 วิ (ครั้งเดียวต่อการร่าย บอสสั้นกว่า)',
  'STONE DANCE': 'ระบำศิลา',
  'Petrify': 'สาปศิลา',
  'Glowing stone crystals rise in a circle at the aim (650 px, r 200) and grip up to 5 foes nearest its centre, turning them to stone: 90 magic dmg and STUNNED for 5 s (bosses shorter).':
    'คริสตัลหินเรืองแสงงอกขึ้นเป็นวงตรงจุดเล็ง (650 px รัศมี 200) เกาะกุมศัตรูที่อยู่ใกล้ศูนย์กลางที่สุดสูงสุด 5 ตัวจนกลายเป็นหิน: ดาเมจเวท 90 และสตั้น 5 วิ (บอสสั้นกว่า)',
  'PETRIFY': 'สาปศิลา',
  'PETRIFIED': 'กลายเป็นหิน',
  'Moon Amber': 'อำพันจันทรา',
  'Jade Earth': 'ปฐพีหยก',
  'Plum Moonstone': 'มุกจันทร์สีพลัม',
  'Moonstone Prison': 'คุกมุกจันทรา',
  'Jade Mountain Seal': 'ผนึกขุนเขาหยก',
  'Amethyst Bloom': 'บุปผาอเมทิสต์',
  // ---------------------------------------------------------------- voice + callouts
  'Only a scratch. My cloak is thick.': 'แค่รอยถลอก เสื้อคลุมข้าหนาพอ',
  'Even the darkest night has a moon.': 'คืนที่มืดที่สุดก็ยังมีจันทร์',
  'Be brave... like that day at Changban.': 'กล้าไว้... เหมือนวันนั้นที่เตียงปัน',
  'Moon above, keep our banner high.': 'จันทร์เบื้องบน ช่วยให้ธงของเราตั้งตระหง่าน',
  'The flag is ours. My lord will be glad.': 'ธงเป็นของเราแล้ว ท่านพี่คงยินดี',
  'Our flag... we will take it back.': 'ธงของเรา... เราจะชิงกลับมา',
  'Get up. I will not leave anyone behind.': 'ลุกขึ้นเถิด ข้าจะไม่ทิ้งใครไว้ข้างหลัง',
  'Zilong... protect... the child...': 'จูล่ง... ปกป้อง... เด็กคนนั้น...',
  'Rest under the moon.': 'หลับใต้แสงจันทร์เถิด',
  'I am Lady Mi. Stay warm, and stay close.': 'ข้าคือบิฮูหยิน อยู่ให้อุ่น และอยู่ใกล้ ๆ กันไว้',
  'Dance, little stones!': 'ร่ายรำเถิด หินน้อยทั้งหลาย!',
  'Be still as stone, under the moon!': 'จงนิ่งดั่งศิลา ใต้แสงจันทร์!',
  // ---------------------------------------------------------------- camp chatter
  'A Dou is safe. That is all that ever mattered.': 'อาเต๊าปลอดภัย แค่นั้นก็เพียงพอแล้ว',
  'My brother Mi Zhu gave my lord gold. I gave him my heart.': 'พี่บิต๊กมอบทองให้ท่านพี่ ส่วนข้ามอบหัวใจ',
  'The moon rabbit keeps watch while we rest.': 'กระต่ายจันทราเฝ้ายามให้ระหว่างที่เราพัก',
};
export default DICT;
