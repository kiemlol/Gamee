// MYTEAM WARLORDS EXPLORE TEXT (user 2026-10-30: "บอกแล้วว่าไม่ยุ่งกับเกมเก่า", "เรือดำ โจรสลัดอะไร ตัว npc เก่ามาได้ไง", "npc เก่ามาหมดเลย
// ไปลบแล้วแก้ไข"): the page-1 places of the Explore map get Three Kingdoms blurbs (no pirates, slimes, goblins, old NPCs or monsters) and
// the trip log speaks Thai Han-era lines. Applied by data/expeditions.js over the old tables (LOCATIONS / EXP_LINES); places keep their
// ids, pins, types and gathered resources.
export const MTW_PLACES = {
  quarry: { blurb: 'เหมืองหินบนผาตะวันออก เคยขุดแร่ส่งกองทัพ ตอนนี้ร้างไป มีแต่เสียงลากเท้าดังออกมาจากในอุโมงค์ตอนกลางคืน', region: 'hills' },
  meadow: { blurb: 'หมู่บ้านเล็กรอบบ่อน้ำเก่า ชาวบ้านใจดี พ่อค้าผ่านทางแวะพักที่นี่ ข่าวรอบแคว้นมารวมกันที่บ่อน้ำนี้', region: 'farm' },
  thicket: { blurb: 'ป่าโอ๊กร่มรื่นระหว่างค่ายกับซากโบราณ มีสมุนไพรกับรังผึ้งเต็มไปหมด ทางเดินคดเคี้ยวหลงง่าย', region: 'forest' },
  harbor: { blurb: 'หมู่บ้านริมแม่น้ำฝั่งตะวันออก เรือสินค้าแวะส่งผ้าและเกลือ ชาวบ้านขยันทำงานตั้งแต่เช้ามืด', region: 'farm' },
  ruins: { name: 'ถ้ำน้ำตก Waterfall Cave', blurb: 'ซากศาลเจ้าเก่าแก่ยุคราชวงศ์ก่อน ด้านหลังได้ยินเสียงน้ำตกดังมาไกลๆ ฝูงลิงชอบมาเล่นแถวนี้', region: 'ruins' },
  glimmerwood: { blurb: 'ป่าบนเนินเขา ต้นไม้ใหญ่ร่มครึ้ม มีเห็ดกับมอสเรืองแสงตอนกลางคืน คนตัดไม้ชอบมาที่นี่', region: 'forest' },
  wreck: { blurb: 'หมู่บ้านไร่นาริมลำธาร นาข้าวสีทอง กังหันน้ำหมุนทั้งวัน มีศาลพระเล็กๆ อยู่ริมสะพานหิน', region: 'farm' },
  moonwell: { blurb: 'ศาลาบนเนินเขา นักเดินทางแวะไหว้ขอพรก่อนออกเดินทาง ลมพัดเย็นสบายตลอดปี', region: 'shrine' },
  lair: { blurb: 'ค่ายร้างของพวกผ้าเหลือง รั้วไม้ผุพัง ธงเหลืองขาดวิ่น ของที่ทิ้งไว้ยังมีให้เก็บอยู่', region: 'lair' },
  frostvein: { blurb: 'ป่าริมแม่น้ำ น้ำใสเย็นจัด หินริมตลิ่งมีสายแร่สีฟ้าแทรกอยู่ ทางนี้มุ่งไปสู่เหมืองบนผา', region: 'forest' },
  frostpeak: { blurb: 'ศาลประตูภูเขา เส้นทางขึ้นเขาสูงชัน หิมะปกคลุมยอดเกือบทั้งปี', region: 'snow' },
  maw: { blurb: 'ป้อมปราการเก่าฝั่งตะวันออก กำแพงหินแตกร้าว เคยเป็นด่านรับศึก ตอนนี้เหลือแต่เสบียงเก่า', region: 'hills' },
};
/** Trip battles (user 2026-10-30: "จุดอื่นๆมันก็ควรมีการสู้นะ แล้วใช้ตัวที่ส่งไปสู้"): the party that was SENT fights, against the
 *  new monsters only - Yellow Turban zombies (data/enemies_exd.js exz_m*) near the mine / stockade / fort side, thieving monkeys
 *  (exm_m*) in the woods / ruins / shrines / villages. Loot = their dungeon materials + old basic resources (never old wearables). */
export const MTW_FOES = {
  exp_zombies: { name: 'ซอมบี้ผ้าเหลือง', th: 'ซอมบี้ผ้าเหลือง', pow: 1, exd: 'zombie', loot: [['ex_ghost_jade', 3], ['ex_rotten_cloth', 3], ['iron_ore', 2], ['leather', 1]] },
  exp_monkeys: { name: 'ฝูงลิงขโมย', th: 'ฝูงลิงขโมย', pow: 0.9, exd: 'monkey', loot: [['ex_monkey_fur', 3], ['ex_fall_pearl', 3], ['gold_ore', 1], ['silver_ore', 1]] },
  // wild beasts (data/enemies_wild.js, user 2026-10-30 "วาดพวกสัตว์ป่าออกมาบ้าง ... ให้เราได้สู้"): the forest places
  exp_beasts: { name: 'สัตว์ป่า', th: 'สัตว์ป่า', pow: 0.95, exd: 'wild', loot: [['leather', 3], ['monster_fang', 2], ['herb', 2], ['wood', 1]] },
  // black-clad forest bandits (data/enemies_bandit.js, user 2026-10-30 "โจรป่าเอาไว้ พบเจอตามจุดต่างๆ มา 1-3 ตัว"): only 1-3 of them per
  // fight (count), resources + a rare Bandit Cloak / Bandit Ring (gear: EX_GEAR, into the wearable bag on claim)
  exp_bandits: { name: 'โจรป่าชุดดำ', th: 'โจรป่าชุดดำ', pow: 0.9, exd: 'bandit', count: [1, 3], loot: [['leather', 3], ['cloth', 3], ['iron_ore', 2], ['silver_ore', 1]], gear: [['bb_cloak', 0.07], ['bb_ring', 0.07]] },
  // chapter 2 'ป่าคำราม' hunts (data/exp_story.js {hunt}): the pack leader + its beasts, fought by the SENT party
  hunt_wolf: { name: 'หมาป่าจ่าฝูง', th: 'หมาป่าจ่าฝูง', pow: 1.05, exd: 'wild', boss: 'wa_wolf', hunt: true, loot: [['wolf_pelt', 3], ['monster_fang', 3]] },
  hunt_boar: { name: 'พญาหมูป่าเขี้ยวเหล็ก', th: 'พญาหมูป่าเขี้ยวเหล็ก', pow: 1.45, exd: 'wild', boss: 'wa_boar', hunt: true, loot: [['leather', 4], ['beast_horn', 2]] },
  // chapter 3 'เงาดำในป่า': the bandit chief (data/enemies_bandit.js bb_chief) in the old Turban stockade, with his men
  hunt_bandit: { name: 'หัวหน้าโจรง้าว', th: 'หัวหน้าโจรง้าว', pow: 1.0, exd: 'bandit', boss: 'bb_chief', hunt: true, loot: [['leather', 4], ['silver_ore', 3], ['iron_ore', 3]], gear: [['bb_cloak', 0.35], ['bb_ring', 0.35]] },
  hunt_tiger: { name: 'ราชาเสือแผลขาว', th: 'ราชาเสือแผลขาว', pow: 1.6, exd: 'wild', boss: 'wa_tiger', hunt: true, loot: [['leather', 4], ['monster_fang', 4], ['gold_ore', 2]] },
};
export const MTW_PLACE_FOES = {
  quarry: ['exp_zombies'], lair: ['exp_zombies', 'exp_bandits'], maw: ['exp_zombies', 'exp_bandits'], frostvein: ['exp_beasts', 'exp_zombies'],
  meadow: ['exp_monkeys', 'exp_bandits'], thicket: ['exp_beasts', 'exp_monkeys', 'exp_bandits'], harbor: ['exp_monkeys', 'exp_bandits'], ruins: ['exp_monkeys'], glimmerwood: ['exp_beasts', 'exp_monkeys'],
  wreck: ['exp_monkeys', 'exp_zombies', 'exp_bandits'], moonwell: ['exp_beasts', 'exp_monkeys'], frostpeak: ['exp_beasts', 'exp_zombies', 'exp_bandits'],
};
export const MTW_LINES = {
  depart: ['ทีมออกเดินทางไป {place} {hero} นำหน้าอย่างฮึกเหิม', '{hero} ตรวจแผนที่สองรอบ แล้วชี้ไปทาง {place}', 'ทีมเดินออกจากค่ายซากุระ {hero2} โบกมือลาเพื่อนๆ', 'เตรียมเสบียงครบ {hero} สั่งออกเดินทางไป {place}!'],
  mine: ['{hero} เหวี่ยงจอบกระแทกหิน ได้ {item} {n} ชิ้น', 'เจอสายแร่ในหินผา ทีมช่วยกันขุดได้ {item} {n} ชิ้น', '{hero} เจอ {item} {n} ชิ้นในรถเข็นแร่เก่า'],
  mineTool: ['จอบอย่างดีช่วยได้มาก {hero} ขุด {item} ได้ {n} ชิ้น', '{hero} ใช้จอบเจาะหินแข็ง ได้ {item} {n} ชิ้น'],
  gather: ['{hero} เก็บ {item} ได้ {n} ชิ้นใต้ร่มไม้', 'ป่าวันนี้ใจดี ได้ {item} {n} ชิ้น', '{hero} ปีนต้นไม้ลงมาพร้อม {item} {n} ชิ้น'],
  relic: ['{hero} ปัดฝุ่นแผ่นหินเก่า เจอ {item} {n} ชิ้น', 'ห้องลับหลังกำแพงร้าว! ข้างในมี {item} {n} ชิ้น', '{hero} อ่านจารึกโบราณ แล้วพบ {item} {n} ชิ้น'],
  coast: ['{hero} เดินเลียบริมน้ำ เก็บ {item} ได้ {n} ชิ้น', 'น้ำลดแล้วทิ้ง {item} ไว้บนหาด {n} ชิ้น'],
  village: ['ชาวบ้านแบ่งผลผลิตให้ ได้ {item} {n} ชิ้น', '{hero} ช่วยซ่อมหลังคาบ้าน เจ้าของบ้านให้ {item} {n} ชิ้น', 'วันตลาดนัด! {hero} แลกเรื่องเล่าศึกกับ {item} {n} ชิ้น', 'ทีมช่วยจับแพะที่หนีออกจากคอก ชาวนาให้ {item} {n} ชิ้น'],
  shrine: ['ทีมไหว้ขอพรที่ศาล ได้ Silver Token {n} เหรียญ', '{hero} จุดธูปบูชา แสงเงินโปรยลงมา ได้ Silver Token {n} เหรียญ'],
  gold: ['{hero} สะดุดถุงเงินที่ฝังดินไว้ ได้ Gold Token {n} เหรียญ!', 'เจอเหรียญในรองเท้าเก่า ได้ Gold Token {n} เหรียญ'],
  chest: ['หีบสมบัติ! {hero} ค่อยๆ เปิดดู ได้ {item}', '{hero} เห็นของแวววาวในพุ่มไม้ ได้ {item}'],
  injury: ['{hero} บาดเจ็บ ต้องกลับไปพักที่ค่าย', '{hero} ข้อเท้าแพลง ต้องพักฟื้นที่ค่ายสักพัก'],
  retreat: ['เหนื่อยกันมากแล้ว ทีมขอกลับค่ายก่อนพร้อมของที่เก็บได้', '{hero} สั่งถอย "พอแค่นี้ก่อนวันนี้!" ทีมเดินทางกลับ'],
  rest: ['ทีมตั้งค่ายพักใต้แสงดาว {hero} เล่าเรื่องศึกเก่า {hero2} ฟังจนหลับ', 'พักกินข้าวกลางวัน {hero} แบ่งหมั่นโถวให้ทุกคน', 'ฝนตกหนัก ทีมหลบในเพิงไม้ {hero} เล่นหมากรุกชนะทุกตา', '{hero} หลงทางนิดหน่อย แล้วก็หาทางกลับเจอ ไม่มีใครพูดถึงอีก'],
  treat: ['{hero} เจอ {item} เก็บไว้ฝากสัตว์เลี้ยงที่ค่าย', 'ใต้พุ่มไม้มี {item} {hero} รีบเก็บใส่ย่าม'],
  shard: ['มีอะไรแวววาวในดิน ได้ {item} {n} ชิ้น', '{hero} เจอ {item} {n} ชิ้นติดอยู่ที่รองเท้า'],
  home: ['ทีมกลับถึงค่ายซากุระ ของเหลือขายได้ Gold Token {n} เหรียญ', 'กลับถึงบ้านแล้ว! {hero} ขายของส่วนเกินได้ Gold Token {n} เหรียญ'],
  homeBeaten: ['ทีมกลับถึงค่ายทั้งเหนื่อยทั้งช้ำ {hero} สัญญาว่าคราวหน้าจะดีกว่านี้'],
  discover: ['จาก {place} ทีมมองเห็นดินแดนใหม่ {n} แห่งบนแผนที่!', 'ปีนเนินใกล้ {place} แล้วเห็นสถานที่ใหม่ {n} แห่ง'],
  ambush: ['{foe} โผล่ออกมาขวางทาง! {hero} ชักอาวุธ ทีมต้องสู้', 'เสียงกรอบแกรบในพุ่มไม้... {foe}! {hero2} ร้องเตือนทุกคน'],
  fightWin: ['{hero} นำทีมตีแตก {foe} ได้สำเร็จ!', '{foe} แตกพ่าย {hero} กับ {hero2} เก็บของที่ทิ้งไว้'],
  fightAuto: ['ทีมสู้กับ {foe} ตามแผนของ {hero} แล้วชนะ', '{hero} สั่งตั้งแถว ไล่ {foe} หนีไปได้'],
  battleWin: ['{hero} นำทีมตีแตก {foe}!'], battleClose: ['ชนะ {foe} อย่างหวุดหวิด {hero} เหนื่อยหอบ'],
  battleLose: ['{foe} มากเกินไป {hero} สั่งถอยกลับค่าย'], sneak: ['{hero} พาทีมย่องผ่าน {foe} ไปได้เงียบๆ'],
  discover1: ['จาก {place} ทีมมองเห็นสถานที่ใหม่อีกแห่งบนแผนที่!', 'พ้น {place} ไปหมอกจางลง เผยสถานที่ใหม่หนึ่งแห่ง'],
};
