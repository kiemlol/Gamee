// Thai for V10 Nils (heroes.js HEROES.nils) + Tofu: voice, ability callouts, hero card text, camp chatter
// (scenes/hub_npc.js LINES.nils), banter pools + duo scripts (game/banter.js). Nils = นิลส์ (warm northern peddler boy:
// ฉัน / นาย; polar cub Tofu = โทฟุ, Barley = บาร์ลีย์, Kuri = คุริ). Hero names in UI stay in Latin script.
const DICT = {
  // ---------------------------------------------------------------- voice + hero card (heroes.js HEROES.nils)
  'Ouch! My abacus says that was too many points of damage.': 'โอ๊ย! ลูกคิดของฉันบอกว่านั่นดาเมจเยอะเกินไปแล้ว',
  'Dark... good thing I always carry a lantern.': 'มืดจัง... ดีนะที่ฉันพกตะเกียงตลอด',
  'I cannot see! Tofu, stay close!': 'มองไม่เห็นเลย! โทฟุ อยู่ใกล้ ๆ ไว้!',
  'Up, banner! Warm and bright!': 'ขึ้นไปเลยธง! อบอุ่นและสว่างไสว!',
  'The flag is ours! That is a good trade.': 'ธงเป็นของเราแล้ว! การค้าที่ดีจริง ๆ',
  'They took our flag? That was not a fair deal!': 'พวกมันชิงธงไปเหรอ? นั่นไม่ใช่การค้าที่ยุติธรรมเลย!',
  'Up you get! Warm your hands, then fight.': 'ลุกขึ้น! อังมือให้อุ่นแล้วค่อยสู้ต่อ',
  'Tofu... keep the fire... going...': 'โทฟุ... ดูแลกองไฟ... ไว้นะ...',
  'Out of the park!': 'ลอยออกนอกสนาม!',
  'Nils, from the snowy north. Need a lantern? A blanket? And this is Tofu.': 'นิลส์ จากดินแดนหิมะทางเหนือ อยากได้ตะเกียงไหม? ผ้าห่มล่ะ? แล้วนี่คือโทฟุ',
  'Batter up!': 'เตรียมตีลูก!',
  'Campfire! Gather round, everyone!': 'กองไฟ! มารวมกันตรงนี้ทุกคน!',
  'Snowfield Peddler': 'พ่อค้าทุ่งหิมะ',
  'Melee / Support Tank': 'ประชิด / แทงก์ซัพพอร์ต',
  'A white-haired peddler boy from the snowy north in a red pom-pom hat, with a huge pack, a lantern and an abacus he swings like a bat. His polar-bear cub Tofu trots behind him and will stand up to anything that threatens him.': 'เด็กหนุ่มพ่อค้าเร่ผมขาวจากดินแดนหิมะทางเหนือ สวมหมวกไหมพรมสีแดงมีปอมปอม แบกเป้ใบใหญ่ ตะเกียง และลูกคิดที่เขาเหวี่ยงเหมือนไม้เบสบอล ลูกหมีขั้วโลกชื่อโทฟุเดินตามหลังเขาและพร้อมลุกขึ้นยืนเผชิญทุกสิ่งที่คุกคามเขา',
  'Little Tofu': 'โทฟุตัวน้อย',
  'Tofu the polar cub bites foes near Nils and takes 15% of his damage. When Nils is in danger Tofu stands guard (50% for 3 s).': 'โทฟุลูกหมีขั้วโลกกัดศัตรูใกล้นิลส์และรับดาเมจแทน 15% เมื่อนิลส์ตกอยู่ในอันตราย โทฟุจะยืนป้องกัน (รับแทน 50% นาน 3 วิ.)',
  'Abacus Club': 'กระบองลูกคิด',
  'A heavy abacus-club swing in front (110°, 118 px): 21 dmg and knockback.': 'เหวี่ยงกระบองลูกคิดหนัก ๆ ไปข้างหน้า (110°, 118 px): ดาเมจ 21 และกระแทกถอย',
  'Home-Run Swing': 'หวดโฮมรัน',
  'A huge baseball swing (150°, 140 px): 40 dmg and a far knockback. Stuns the main target 1 s, others 35%.': 'หวดแบบเบสบอลสุดแรง (150°, 140 px): ดาเมจ 40 และกระเด็นไกล สตันเป้าหลัก 1 วิ. ตัวอื่นมีโอกาส 35%',
  'Cosy Campfire': 'กองไฟอบอุ่น',
  'Lights a campfire for 8 s: allies near it (r 170) heal 3.5% max HP/s and get +20% DEF and M.DEF (lasts 2 s after leaving).': 'จุดกองไฟนาน 8 วิ.: พันธมิตรใกล้กองไฟ (r 170) ฟื้น HP 3.5% ต่อวินาที และได้ DEF และ M.DEF +20% (คงอยู่ 2 วิ. หลังออกจากวง)',
  'COSY CAMPFIRE!': 'กองไฟอบอุ่น!',
  'HOME RUN!': 'โฮมรัน!',
  'COSY': 'อบอุ่น',
  'GUARD!': 'ป้องกัน!',
  'TOFU DOWN': 'โทฟุหมดแรง',
  'GRR!': 'แง่ว!',
  'Hero companion: Tofu': 'คู่หูฮีโร่: โทฟุ',
  'Polar Cub': 'ลูกหมีขั้วโลก',
  'Tofu follows Nils everywhere, bites the monsters next to him and takes part of every hit on Nils. When Nils is in danger, Tofu stands up and guards him.': 'โทฟุตามนิลส์ไปทุกที่ กัดมอนสเตอร์ที่อยู่ข้าง ๆ เขา และรับดาเมจแทนส่วนหนึ่งของทุกการโจมตีที่นิลส์โดน เมื่อนิลส์ตกอยู่ในอันตราย โทฟุจะลุกขึ้นยืนป้องกันเขา',
  'Knocked out, Tofu gets back up after a short nap. Tofu is not a pet: Nils can still take one of your pets along.': 'ถ้าหมดแรง โทฟุจะลุกขึ้นมาใหม่หลังงีบสั้น ๆ โทฟุไม่ใช่สัตว์เลี้ยง นิลส์ยังพาสัตว์เลี้ยงของคุณไปด้วยได้',
  // ---------------------------------------------------------------- camp chatter (scenes/hub_npc.js LINES.nils)
  'Tofu sleeps on my blanket roll. I sleep next to it. On the snow.': 'โทฟุนอนบนผ้าห่มม้วนของฉัน ส่วนฉันนอนข้าง ๆ บนหิมะ',
  'My abacus never lies. It just hits hard.': 'ลูกคิดของฉันไม่เคยโกหก แค่ตีแรงไปหน่อย',
  'Up north we sell warm things. Down here everyone wants cold milk.': 'ทางเหนือเราขายของอุ่น ๆ แต่ที่นี่ทุกคนอยากได้นมเย็น',
  'The lantern on my pack has never gone out. Not once.': 'ตะเกียงบนเป้ของฉันไม่เคยดับเลยสักครั้ง',
  'Tofu was a tiny snowball when I found him. Now he is a slightly bigger snowball.': 'ตอนฉันเจอโทฟุ เขาเป็นก้อนหิมะเล็ก ๆ ตอนนี้เป็นก้อนหิมะที่ใหญ่ขึ้นนิดหน่อย',
  'I learned to swing in the snow-bat league. Our ball was a snowball.': 'ฉันหัดตีลูกในลีกตีหิมะ ลูกบอลของเราคือก้อนหิมะ',
  'Sit by the fire. Hands first, then feet. That is the northern way.': 'มานั่งข้างกองไฟสิ อังมือก่อนแล้วค่อยอังเท้า นั่นคือวิถีชาวเหนือ',
  'Red hat, red scarf, red mittens. Easy to find in a blizzard.': 'หมวกแดง ผ้าพันคอแดง ถุงมือแดง หาตัวง่ายตอนพายุหิมะ',
  // ---------------------------------------------------------------- banter pools (game/banter.js)
  'Brr. Even the dungeon is warmer than home.': 'บรื๋อ ขนาดดันเจี้ยนยังอุ่นกว่าบ้านฉันเลย',
  'Tofu, sniff. Monsters or snacks?': 'โทฟุ ดมดูสิ มอนสเตอร์หรือของกิน?',
  'Batter up, monster!': 'เตรียมตัวรับลูกนะ เจ้ามอนสเตอร์!',
  'My abacus counts how many hits you can take. Not many.': 'ลูกคิดของฉันนับว่าแกรับได้กี่ที ไม่เยอะหรอก',
  'That adds up!': 'บวกเลขลงตัว!',
  'Nice hit! Ten points!': 'ตีสวย! สิบคะแนน!',
  'Great work! Tofu is clapping. Sort of.': 'เก่งมาก! โทฟุปรบมืออยู่ ประมาณนั้น',
  'Hold on! Warm hands are coming!': 'อดทนไว้! มือที่อบอุ่นกำลังไป!',
  'Tofu, guard them!': 'โทฟุ ไปคุ้มกันพวกเขา!',
  'Thanks! Have a free blanket.': 'ขอบใจ! เอาผ้าห่มไปฟรีผืนนึง',
  'You saved me! Tofu says thank you too.': 'นายช่วยฉันไว้! โทฟุก็ขอบคุณเหมือนกัน',
  'That one is bigger than a snow troll!': 'ตัวนั้นใหญ่กว่าโทรลหิมะอีก!',
  'Big target. Easy home run.': 'เป้าใหญ่ โฮมรันง่าย ๆ',
  'Scared? Sit by the fire for a moment.': 'กลัวเหรอ? มานั่งข้างกองไฟสักครู่สิ',
  'Up north the nights are darker. We will be fine.': 'ทางเหนือกลางคืนมืดกว่านี้อีก เราไม่เป็นไรหรอก',
  'Flag up! Warm and bright!': 'ธงขึ้นแล้ว! อบอุ่นและสว่างไสว!',
  'Tofu will guard it. He is very serious.': 'โทฟุจะเฝ้ามันเอง เขาจริงจังมาก',
  'All clear! Time for hot cocoa.': 'เคลียร์หมด! ได้เวลาโกโก้ร้อนแล้ว',
  'Good trade today. Everyone is still here.': 'วันนี้ค้าขายดี ทุกคนยังอยู่ครบ',
  // duo scripts
  'Barley! Trade you a lantern for a basket of apples?': 'บาร์ลีย์! แลกตะเกียงกับแอปเปิลหนึ่งตะกร้าไหม?',
  'Deal! But Kuri gets to sniff Tofu first.': 'ตกลง! แต่ขอให้คุริดมโทฟุก่อนนะ',
  'Tofu says that is acceptable.': 'โทฟุบอกว่ารับได้',
  'Nils, your bear cub keeps following me.': 'นิลส์ ลูกหมีของนายตามฉันไม่เลิกเลย',
  'He likes the cold around you. Very cosy for him.': 'เขาชอบความเย็นรอบตัวเธอ สบายตัวสำหรับเขามาก',
  'Cosy is not a word people use about me. ...Fine. He can stay.': 'ไม่มีใครใช้คำว่าสบายกับฉันหรอก ...ก็ได้ ให้มันอยู่ก็ได้',
};

// ---------------------------------------------------------------- camp chatter with the adventurer's name
const NAMED = {
  '{name}! Come warm up by the fire!': '{name}! มาอังไฟให้อุ่นก่อนสิ!',
  'Welcome back, {name}. Tofu kept your seat warm.': 'ยินดีต้อนรับกลับ {name} โทฟุอุ่นที่นั่งไว้ให้แล้ว',
  '{name}! Want to see my new swing?': '{name}! อยากดูท่าตีใหม่ของฉันไหม?',
  'Ah, {name}. Need a lantern? First one is free.': 'อา {name} อยากได้ตะเกียงไหม? อันแรกฟรี',
  'A home run, {name}! Everyone home safe!': 'โฮมรันเลย {name}! ทุกคนกลับบ้านปลอดภัย!',
  'Snowstorms pass, {name}. Next time we win.': 'พายุหิมะก็ผ่านไป {name} คราวหน้าเราชนะแน่',
};
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const who = (n) => (n === 'friend' ? 'เพื่อน' : n);
export const rules = Object.keys(NAMED).map((en) => [
  new RegExp('^' + esc(en).replace('\\{name\\}', '(.{1,40}?)') + '$'),
  (m) => NAMED[en].replace('{name}', () => who(m[1])),
]);
export default Object.assign(DICT, NAMED);
