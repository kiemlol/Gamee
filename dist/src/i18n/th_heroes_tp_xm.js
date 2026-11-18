// Thai for the STORY heroes Tie Ping (เถี่ยผิง) + Xue Ming (เสวี่ยหมิง) (heroes.js HEROES.tieping / .xueming, abilities_tp_xm.js):
// hero card, skill names + short descriptions, voice, ability callouts, camp chatter. Keys = the exact English strings.
// Tie Ping = ข้า / เจ้า (steady guardian girl); Xue Ming = ข้า / ท่าน (calm strategist).
const DICT = {
  // ---------------------------------------------------------------- Tie Ping: card + kit
  'Iron Screen': 'ฉากเหล็ก',
  'Tank / Team Guard': 'แทงค์ / คุ้มกันทีม',
  'A steady young guardian with a sword and a big iron shield. Where Tie Ping plants her shield, the line holds - and when she throws it, it does not come back alone.':
    'ผู้พิทักษ์สาวใจนิ่ง ถือดาบกับโล่เหล็กใบใหญ่ ที่ใดเถี่ยผิงปักโล่ แนวรบที่นั่นไม่มีวันแตก และเมื่อนางขว้างโล่ออกไป มันไม่เคยกลับมาตัวเปล่า',
  'Her big shield: she takes 8% less damage from every hit.': 'โล่ใบใหญ่ของนาง: รับดาเมจน้อยลง 8% ทุกครั้งที่โดนโจมตี',
  'Shield Bang Rally': 'เคาะโล่รวมพล',
  'Bangs her shield: she and every ally within 340 px get physical DEF +50% but move speed -50% for 10 s.':
    'เคาะโล่เรียกพล: ตัวนางและพวกพ้องในระยะ 340 px ได้ป้องกันกายภาพ +50% แต่ความเร็วเดิน -50% นาน 10 วิ',
  'Ricochet Shield': 'โล่สะท้อนพิฆาต',
  'Throws her shield at a foe (650 px): it ricochets to 3 foes in total (450 px between hops); each takes 45 + 3 x her DEF and is STUNNED for 2 s.':
    'ขว้างโล่ใส่ศัตรู (650 px) โล่เด้งต่อไปรวม 3 ตัว (ห่างกันไม่เกิน 450 px) แต่ละตัวโดน 45 + 3 x DEF ของนาง และติดสตัน 2 วิ',
  'A sword slash in front (110 deg, 115 px): 16 dmg.': 'ฟันดาบไปด้านหน้า (110 องศา, 115 px): 16 ดาเมจ',
  // ---------------------------------------------------------------- Tie Ping: voice + callouts
  'Still standing. Shield up.': 'ยังยืนไหว โล่ขึ้น!',
  'Dark... stay behind my shield.': 'มืดจัง... อยู่หลังโล่ข้าไว้',
  'Close ranks!': 'รวมแถว!',
  'I will guard the banner.': 'ข้าจะเฝ้าธงเอง',
  'Flag taken. Nobody gets past.': 'ได้ธงแล้ว ไม่มีใครผ่านไปได้',
  'Shields forward - take it back!': 'โล่ไปข้างหน้า ชิงคืนมา!',
  'Up! I have you covered.': 'ลุกขึ้น! ข้าคุ้มกันเจ้าอยู่',
  'The screen... broke...': 'ฉากเหล็ก... แตกแล้ว...',
  'Blocked. Done.': 'กันไว้ได้ จบ',
  'Tie Ping. Stand behind me.': 'ข้าเถี่ยผิง อยู่หลังข้าไว้',
  'Shields together!': 'โล่รวมใจ!',
  'Ricochet!': 'เด้งไปเลย!',
  'RICOCHET SHIELD!': 'โล่สะท้อนพิฆาต!',
  'An iron screen is only strong if everyone stands behind it.': 'ฉากเหล็กจะแข็งแรงก็ต่อเมื่อทุกคนยืนอยู่ข้างหลังมัน',
  'I polish the shield every night. It saves us every day.': 'ข้าขัดโล่ทุกคืน มันช่วยชีวิตพวกเราทุกวัน',
  'My lamb sleeps on my shield. It is the warmest bed in camp.': 'ลูกแกะของข้านอนบนโล่ เป็นที่นอนที่อุ่นที่สุดในค่าย',
  // ---------------------------------------------------------------- Xue Ming: card + kit
  'Snow Strategist': 'กุนซือหิมะ',
  'Ranged Magic / Freeze': 'เวทระยะไกล / แช่แข็ง',
  'A calm white-haired strategist with a feather fan. He reads the battle like falling snow - one cold idea at a time, until the whole field is frozen still.':
    'กุนซือผมขาวใจเย็นกับพัดขนนก อ่านสนามรบเหมือนหิมะที่โปรยลงมา ทีละแผนอันเยือกเย็น จนทั้งสนามแข็งนิ่งไปหมด',
  'Frost Breath': 'ลมหายใจน้ำค้างแข็ง',
  'His snow shards chill foes for 1 s (slower).': 'เศษหิมะของเขาทำให้ศัตรูหนาวสั่น 1 วิ (ช้าลง)',
  'Snow Shard': 'เศษหิมะ',
  'A small snow shard from the fan (760 px): 12 magic dmg.': 'ปล่อยเศษหิมะเล็ก ๆ จากพัด (760 px): ดาเมจเวท 12',
  'Ice Spear': 'หอกน้ำแข็ง',
  'Launches a glowing ice spear straight ahead (780 px) that pierces the whole line: 34 magic dmg to every foe, each with a 50% chance to be FROZEN for 2 s.':
    'ยิงหอกน้ำแข็งเรืองแสงพุ่งตรง (780 px) ทะลุทั้งแถว: ศัตรูทุกตัวโดนดาเมจเวท 34 และมีโอกาส 50% ถูกแช่แข็ง 2 วิ',
  'Glowing Blizzard': 'พายุหิมะเรืองแสง',
  'A wide glowing blizzard (r 300) falls on the aim (700 px): every foe inside takes 25 magic dmg and is FROZEN for 3 s; it keeps snowing for 3.5 s (8 dmg every 0.5 s) and freezes foes that walk in.':
    'พายุหิมะเรืองแสงวงกว้าง (รัศมี 300) ลงที่จุดเล็ง (700 px): ศัตรูทุกตัวในวงโดนดาเมจเวท 25 และถูกแช่แข็ง 3 วิ หิมะตกต่อ 3.5 วิ (8 ดาเมจทุก 0.5 วิ) และแช่แข็งศัตรูที่เดินเข้ามา',
  // ---------------------------------------------------------------- Xue Ming: voice + callouts
  'Cold... but the plan holds.': 'หนาว... แต่แผนยังไม่พัง',
  'Darkness is only snow without moonlight.': 'ความมืดก็แค่หิมะที่ไร้แสงจันทร์',
  'Calm. Think. Freeze them.': 'ใจเย็น คิด แล้วแช่แข็งพวกมัน',
  'Rise, banner. Bright as snow.': 'ตั้งขึ้นเถิดธง สว่างดั่งหิมะ',
  'The flag is ours, as planned.': 'ธงเป็นของเรา ตามแผน',
  'A small setback. Retake it.': 'พลาดเล็กน้อย ชิงคืนมา',
  'Up. The snow is not done with us.': 'ลุกขึ้นเถิด หิมะยังไม่จบกับพวกเรา',
  'The snow... melts...': 'หิมะ... ละลาย...',
  'Still as winter.': 'นิ่งดั่งเหมันต์',
  'Xue Ming. Strategist of the snow.': 'ข้าเสวี่ยหมิง กุนซือแห่งหิมะ',
  'Ice Spear!': 'หอกน้ำแข็ง!',
  'Glowing Blizzard!': 'พายุหิมะเรืองแสง!',
  'ICE SPEAR': 'หอกน้ำแข็ง',
  'GLOWING BLIZZARD!': 'พายุหิมะเรืองแสง!',
  'Snow falls without hurry. So should good plans.': 'หิมะตกโดยไม่รีบร้อน แผนที่ดีก็ควรเป็นเช่นนั้น',
  'A feather fan is cooler than a fire. Also, it is cooler.': 'พัดขนนกเย็นกว่ากองไฟ และก็เท่กว่าด้วย',
  'Every snowflake has six arms. Every plan needs six answers.': 'เกล็ดหิมะทุกเกล็ดมีหกแฉก ทุกแผนก็ต้องมีหกคำตอบ',
};
export default DICT;
