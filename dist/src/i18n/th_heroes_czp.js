// Thai for CUI ZHOUPING ซุยเป๋ง (heroes.js HEROES.cuizhouping, C100, 2026-10-31): hero card, voice, camp chatter, costume names.
// Kit = OWN (abilities_cuizhouping.js, 2026-10-31; Zenvoker's mechanics, new looks): Feather Gust basic, trait Heaven's Cycle, Heaven's Gale
// Pillar, Mist-Mountain Sanctum + the 3 skill looks / 3 ult designs.
// Keys = the exact English strings. ข้า / ท่าน (carefree, witty wandering hermit scholar, friend of Zhuge Liang).
const DICT = {
  // ---------------------------------------------------------------- kit
  'Ranged Magic / Zone': 'เวทระยะไกล / คุมพื้นที่',
  "Heaven's Cycle": 'วัฏจักรฟ้า',
  "His feathers ride Heaven's cycle in turn: wind, cloud, star. Every 3rd Feather Gust (the star) bursts for 60% splash damage in 80 px.":
    'ขนนกของเขาหมุนเวียนตามวัฏจักรฟ้า: ลม เมฆ ดาว ทุกการโจมตีปกติครั้งที่ 3 (ดาว) จะระเบิดกระจายสร้างความเสียหาย 60% ในรัศมี 80 px',
  'Feather Gust': 'ขนนกลมพัด',
  'A small glowing feather on the wind whose colour cycles wind, cloud, star (780 px): 12 magic dmg.':
    'ขนนกเรืองแสงเล็กๆ ลอยไปกับสายลม สีเปลี่ยนวนเป็น ลม เมฆ ดาว (780 px): ความเสียหายเวท 12',
  "Heaven's Gale Pillar": 'เสาวายุสวรรค์',
  'Calls a pillar of wind and starlight down from the sky into a circle (r 150) ANYWHERE on the screen. After 0.6 s it strikes everything inside for 76 magic dmg; nothing outside is hit.':
    'เรียกเสาลมและแสงดาวลงจากฟ้าสู่วงกลม (รัศมี 150) ตรงไหนก็ได้บนหน้าจอ หลัง 0.6 วิ จะกระแทกทุกตัวในวง ความเสียหายเวท 76 ข้างนอกวงไม่โดน',
  'Mist-Mountain Sanctum': 'แดนศักดิ์สิทธิ์หมอกขุนเขา',
  'A field of mountain mist covers the ground at the aim point (r 300, up to 760 px away) for 10 s. Spikes burst up (20 dmg) and grip every foe inside: they are slowed by 80% and take 16 damage per second for as long as they stay inside.':
    'หมอกขุนเขาปกคลุมพื้นที่จุดที่เล็ง (รัศมี 300 ไกลสุด 760 px) นาน 10 วิ หนามพุ่งขึ้นจากพื้น (ความเสียหาย 20) และตรึงศัตรูทุกตัวในเขต: ช้าลง 80% และเสียเลือด 16 ต่อวินาทีตราบที่ยังอยู่ข้างใน',
  'MIST-MOUNTAIN SANCTUM': 'หมอกขุนเขา!',
  'Wind of Heaven, come down!': 'วายุแห่งสวรรค์ จงลงมา!',
  'Mist of the mountains - hold them still.': 'หมอกแห่งขุนเขา ตรึงพวกมันไว้',
  // skill looks (CZP_LOOK) + ult designs (CZP_ULT)
  'Sky Gale': 'วายุฟ้าคราม',
  'Starlit Silver': 'เงินแสงดาว',
  'Twilight Ink': 'หมึกสนธยา',
  'Frost-Mist Peak': 'ยอดเขาหมอกน้ำแข็ง',
  'Cloud Sea': 'ทะเลเมฆ',
  'Ink-Wash Mountain': 'ขุนเขาภาพหมึก',
  'Cui Zhouping': 'ซุยเป๋ง',
  'Wandering Hermit': 'ปราชญ์พเนจร',
  "The free-spirited hermit scholar and friend of Zhuge Liang, who told Liu Bei that peace and chaos follow Heaven's turning. Relaxed, witty and wise, he fights with feather-fan magic.":
    'ปราชญ์สันโดษผู้รักอิสระและสหายของขงเบ้ง ผู้บอกเล่าปี่ว่าความสงบและความวุ่นวายย่อมหมุนเวียนตามวิถีฟ้า สบายๆ มีไหวพริบและเฉลียวฉลาด เขาต่อสู้ด้วยเวทจากพัดขนนก',
  // ---------------------------------------------------------------- voice + callouts
  'Just a scratch. The hills have treated me worse.': 'แค่รอยขีดข่วน ภูเขายังเคยเล่นงานข้าหนักกว่านี้',
  'Darkness? Then we walk slowly and listen to the wind.': 'มืดหรือ? งั้นก็เดินช้าๆ แล้วฟังเสียงลม',
  'Easy, friends. Order and chaos both pass.': 'ใจเย็นสหาย ความสงบและความวุ่นวายล้วนผ่านไป',
  'Rise, banner, and catch the mountain wind.': 'ธงเอ๋ย จงตั้งขึ้นรับลมภูเขา',
  'The flag is ours. Heaven turned our way.': 'ธงเป็นของเราแล้ว ฟ้าหมุนมาทางเรา',
  'They took our flag? Heaven turns, we take it back.': 'พวกมันยึดธงเราหรือ? ฟ้าย่อมหมุนเวียน เราก็ยึดคืนมา',
  'Up you get, friend. The road is still long.': 'ลุกขึ้นเถิดสหาย ทางยังอีกยาวไกล',
  'Heaven... turns again...': 'ฟ้า... หมุนเวียนอีกแล้ว...',
  'Peace and chaos - you chose chaos.': 'สงบหรือวุ่นวาย เจ้าเลือกความวุ่นวายเอง',
  'Cui Zhouping, a wanderer of the hills. Well met.': 'ข้าซุยเป๋ง คนพเนจรแห่งขุนเขา ยินดีที่ได้พบ',
  // ---------------------------------------------------------------- camp chatter
  'Kongming and I talk all night. He never lets me win at chess.': 'ข้ากับขงเบ้งคุยกันได้ทั้งคืน แต่เขาไม่เคยยอมแพ้หมากข้าสักตา',
  'Peace follows chaos, chaos follows peace. Have some tea.': 'สงบตามด้วยวุ่นวาย วุ่นวายตามด้วยสงบ ดื่มชาก่อนเถิด',
  'A feather fan and a free road. What more does a man need?': 'พัดขนนกหนึ่งเล่มกับทางที่เป็นอิสระ ชายคนหนึ่งจะต้องการอะไรอีกเล่า',
  // ---------------------------------------------------------------- costumes (data/skins.js SKINS.cuizhouping)
  'Ink-Wash Fan': 'พัดหมึกจีน',
  'Wind-Chime Staff': 'ไม้เท้ากระดิ่งลม',
  'White robe with grey ink-wash mountain patterns and a black sash, slate-blue sleeves, a gourd and a scroll at the belt, a long low ponytail with blue-grey and white ribbons, an open black-and-white feather fan (design c100_cuizhouping #5).':
    'เสื้อคลุมขาวลายภูเขาหมึกจีนสีเทา คาดผ้าสีดำ แขนเสื้อสีฟ้าหม่น น้ำเต้ากับม้วนคัมภีร์ที่เอว ผมหางม้าต่ำยาวผูกริบบิ้นฟ้าหม่นกับขาว และพัดขนนกขาวดำที่กางออก',
  'Blue-and-white robe with wave patterns and a straw-feather rain-cape, a white headband and a small gold crown on a top bun, a gourd and a scroll at the belt, a long twisted wooden staff with a cloud head and a hanging wind-chime (design c100_cuizhouping #8).':
    'เสื้อคลุมฟ้าขาวลายคลื่น สวมเสื้อกันฝนฟางขนนก คาดผ้าคาดหัวสีขาวกับมงกุฎทองเล็กบนมวยผม น้ำเต้ากับม้วนคัมภีร์ที่เอว และไม้เท้าไม้บิดเกลียวยาว หัวรูปเมฆห้อยกระดิ่งลม',
};
export default DICT;
