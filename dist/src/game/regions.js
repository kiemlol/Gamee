// REGIONS (user 2026-10-24: "ในหน้า warmap ผมอยากให้เป็นระบบยึดเมืองสำหรับผู้เล่นในอนาคต ... ปิดจุดต่างๆก่อน เหลือแค่เมืองเดียว เมื่อกด
// เข้าไปจะมี map ที่ซูมเข้าไป ... มีปราสาทซากุระของเรา อยู่ข้างๆกับหมู่บ้าน ... หมู่บ้านใกล้ๆอีกแห่งสำหรับทำ story เริ่มต้น และมีบอส 3 แห่ง
// 30 ด่าน เอาด่านแรกไปใส่ในนี้ด้วย"). The War Map (scenes/warmap.js) shows only WORLD_CITIES (the other world places of
// game/march.js MARCH_LOCATIONS stay in the data for the future conquest layer, hidden for now). Picking a city zooms into its
// REGION map: home landmarks + 30 stages along the road, a boss every 10th stage. Stage 1 = the playable march 'yt1'.
// Plan: docs/design/warmap_regions_plan.md. Pure data.
//   place {id, name, th, type (icons/place/<type>), x, y (fraction of the region painting), no (stage 1..30) | home: true,
//          level (MARCH_LEVELS id or null = coming soon), boss (planned boss name, boss stages), landTh, story}

/** World view: the only open city for now. */
export const WORLD_CITIES = [
  { id: 'jizhou', name: 'Jizhou', th: 'แคว้นกิจิ๋ว', type: 'city', x: 0.42, y: 0.65, region: 'ji',   // the sakura city on bg/warmap (stage_map/wm5_B.png, 2026-10-29)
   
    landTh: 'แคว้นทางเหนือ ดินแดนบ้านเกิดของเรา โจรโพกผ้าเหลืองกำลังลุกฮือ', story: 'ปราสาทซากุระของเราอยู่ที่นี่ ปราบกบฏโจรโพกผ้าเหลืองให้สิ้นทั้งแคว้น 20 ด่าน · บอส 3 แห่ง' },
  // REGION 2 (user 2026-10-31: "เมื่อเอาชนะด่านของเตียวก๊กได้แล้ว เนื้องเรื่องจะเปิด แผนที่ใหม่ ให้เปิด ตำแหน่งต่อไปตรงนี้" - the walled town north-east of
  // Jizhou): after Zhang Jiao the court makes Liu Bei magistrate of Anxi county in Zhongshan. unlock 'ch1' = Chapter 1 cleared (game/war_points.js wpUnlocked).
  { id: 'zhongshan', name: 'Zhongshan', th: 'แคว้นจงซาน', type: 'city', x: 0.478, y: 0.504, region: 'zs', unlock: 'ch1',
    landTh: 'แคว้นทางเหนือของกิจิ๋ว เมืองอันฮีที่เล่าปี่ได้รับแต่งตั้งเป็นนายอำเภอ เศษทัพผ้าเหลืองยังซ่อนอยู่ตามเขา',
    story: 'บทที่ 2: กวาดล้างเศษทัพผ้าเหลืองและเชื้อซอมบี้ · 20 ด่าน · กวนอูและเตียวหุยร่วมรบทุกด่าน' },
];
/** The story beat when region 2 opens (scenes/warmap.js shows it once: profile.wmSeen.zs). */
export const REGION2_STORY = { title: 'แคว้นใหม่เปิดแล้ว: แคว้นจงซาน', lines: [
  ['liubei', 'เตียวก๊กพ่ายแล้ว ราชสำนักแต่งตั้งข้าเป็นนายอำเภออันฮีในแคว้นจงซาน'],
  ['guanyu', 'แต่เศษทัพผ้าเหลืองยังซ่อนตัวอยู่ในหมู่บ้าน ในเหมือง และค่ายกลางแคว้น... ศพในแคว้นก็เริ่มลุกขึ้นเดิน'],
  ['liubei', 'ข้าจะรับตราตำแหน่งได้ก็ต่อเมื่อแคว้นนี้สงบ น้องรอง น้องสาม ไปช่วยท่านกวาดล้างให้หมดทุกด่าน'],
  ['zhangfei', 'ฮ่า! 20 ด่านก็ไม่หนักมือข้า! ส่วนหอสัญญาณข้างกิจิ๋วก็เปิดให้แย่งชิงแล้วด้วย!'],
] };

const S = (no, name, th, type, x, y, landTh, extra) => Object.assign({ id: 'ji' + no, no, name, th, type, x, y, level: null, landTh }, extra || null);

export const REGIONS = {
  ji: {
    id: 'ji', name: 'Jizhou', th: 'แคว้นกิจิ๋ว', bg: 'bg/region_ji', paintedRoad: true,   // the road is in the painting (no dotted line)
    places: [
      // NEW MAP (user 2026-10-29: "อัน 3 น่ารักมาก ชอบสไตล์นี้เลย", "ตรงสีแดงให้เชื่อมถนน ให้ออกนอกจอ", "วง 1 คือป้อมเลย 2 3 คือหมู่บ้านข้างๆ
      // ให้เข้ากับเนื้อเรื่อง อาจจะเป็น 20 ด่าน ไม่ต้องไปที่เหมืองหรือโรงตัดไม้"): bg/region_ji = assets/src/stage_map/rj7_B.png (flat cartoon),
      // 20 stages on the road (the mine and the lumber camp are scenery). Old 30-stage layout: backup/ch1_20stages/regions.js.
      // home: our castle = the camp (stage 1 is fought at its gate)
      { id: 'home', home: true, name: 'Sakura Castle', th: 'ปราสาทซากุระของเรา', type: 'palace', x: 0.51, y: 0.775, landTh: 'บ้านของเรา · ค่ายทัพและหน้าจัดทัพอยู่ที่นี่', camp: true },
      // ---- route 1: the fort, the two villages beside it, then up the valley -> the Yellow Turban fortress (boss 1)
      S(1, 'Sakura Fort Gate', 'ศึกหน้าป้อมซากุระ', 'fort', 0.51, 0.885, 'โจรบุกถึงประตูป้อม เดินทัพบุก 3 ช่วง', { story: 'โจรโพกผ้าเหลืองบุกถึงหน้าป้อมซากุระ! ตีพวกมันให้แตกแล้วยึดป้อมคืน' }),
      S(2, 'Peach Blossom Village', 'หมู่บ้านดอกท้อ', 'village', 0.75, 0.79, 'หมู่บ้านข้างป้อม ชาวบ้านถูกจับไว้'),
      S(3, 'Old Well Village', 'หมู่บ้านบ่อน้ำเก่า', 'village', 0.28, 0.82, 'หมู่บ้านบ่อน้ำโบราณ ต้นเรื่องของโรคระบาด'),
      S(4, 'Trampled Fields', 'ทุ่งนาถูกเหยียบ', 'farm', 0.575, 0.705, 'นาข้าวโล่ง ศัตรูมาเป็นกลุ่มใหญ่'),
      S(5, 'Stone Bridge', 'สะพานหิน', 'bridge', 0.49, 0.63, 'ข้ามสะพานหิน ศัตรูรอที่ฝั่งตรงข้าม'),
      S(6, 'Bandit Lookout', 'จุดซุ่มของโจร', 'camp', 0.60, 0.56, 'ค่ายเล็กกลางทุ่ง โจรซุ่มโจมตี'),
      S(7, 'Fortress Approach', 'หน้าค่ายโจร', 'fort', 0.725, 0.49, 'ด่านหน้าค่ายใหญ่ โจรอีลิตเฝ้า'),
      S(8, 'Yellow Turban Fortress', 'ค่ายใหญ่โจรโพกผ้าเหลือง', 'boss', 0.53, 0.46, 'ค่ายไม้ใหญ่กลางหุบเขา', { boss: 'เตียวเหลียง (Zhang Liang) แม่ทัพมนุษย์ · มีการประลอง' }),
      // ---- route 2: up the right side of the valley -> the mountain stronghold (boss 2)
      S(9, 'Pine Trail', 'ทางสนขึ้นเขา', 'pass', 0.66, 0.42, 'ทางขึ้นเขา ป่าทึบ'),
      S(10, 'Lonely Watchtower', 'หอสังเกตการณ์ร้าง', 'watchtower', 0.71, 0.368, 'ยึดหอคอยคืน มีนักธนูบนหอ'),
      S(11, 'Cliffside Path', 'ทางเลียบหน้าผา', 'pass', 0.765, 0.33, 'ทางแคบเลียบผา'),
      S(12, 'Eagle Pass', 'ช่องเขาอินทรี', 'pass', 0.778, 0.285, 'ช่องเขาแคบ นักธนูบนผา'),
      S(13, 'Cliff Camp', 'ค่ายริมผา', 'camp', 0.755, 0.24, 'ค่ายสุดท้ายก่อนถึงป้อมเขา'),
      S(14, 'Mountain Stronghold', 'ป้อมภูเขาโพกผ้าเหลือง', 'boss', 0.70, 0.20, 'ป้อมหินบนเนินเขา', { boss: 'เตียวโป้ (Zhang Bao) แม่ทัพปฐพี · มีการประลอง' }),
      // ---- route 3: the left loop of the north road -> the Yellow Turban headquarters (boss 3)
      S(15, 'North Road', 'ถนนสายเหนือ', 'pass', 0.565, 0.372, 'ถนนโล่ง ทัพโจรวิ่งเข้าใส่'),
      S(16, 'Farm Ruins', 'ซากไร่นา', 'farm', 0.41, 0.345, 'ไร่ที่ถูกเผา ศัตรูซ่อนในทุ่ง'),
      S(17, 'Supply Depot', 'คลังเสบียงโจร', 'camp', 0.45, 0.272, 'เผาคลังเสบียงตัดกำลังโจร'),
      S(18, 'Hill Road', 'ทางเนินเขา', 'pass', 0.53, 0.225, 'ทางขึ้นสู่เมืองโจร ศัตรูเต็มเนิน'),
      S(19, 'Headquarters Gate', 'ประตูกองบัญชาการ', 'fort', 0.51, 0.165, 'ซุ้มประตูหน้าเมือง อีลิตทั้งหมด'),
      S(20, 'Yellow Turban HQ', 'กองบัญชาการโพกผ้าเหลือง', 'boss', 0.51, 0.085, 'เมืองกำแพงใหญ่ ธงเหลืองเต็มเมือง', { boss: 'เตียวก๊ก (Zhang Jiao) มหาปราชญ์สวรรค์ · มีการประลอง' }),
    ],
  },
};

// REGION 2: ZHONGSHAN (user 2026-10-31: "แค้วใหม่เปิดเลยแล้วออกแบบ ฉากใหม่ ให้มีหมู่บ้านอะไรออกแบบเบื้อต้นก่อน"). Painting bg/region_2 (the user's pick,
// region2_A4); 4 villages + 3 production places (iron mine, pottery kiln, salt & dye works) on the village system (game/villages.js VILLAGES map 'zs': daily requests,
// goodwill, a daily gift of their goods), the county city / watchtower / shrine (info), 6 planned stages on the roads (coming soon, no level yet).
// The horse ranch was dropped (no ranch in the art): the horse trader Zhang Shiping visits the market village. (R.fallback = a zoomed stand-in painting.)
// CHAPTER 2 (user 2026-11-01: "ในแค้วนที่ 2 ให้เอาระบบหมู่บ้านอะไรออกก่อน ทำระบบเนื้อเรื่อง ... ประมาณ 20 ด่าน ... หมู่บ้าน เหมือง ค่ายโจรตรงกลางเป็น
// จุดสุดท้าย"): the village pins are off this map (game/villages.js keeps its data), 20 story stages ch2_01..ch2_20 (game/chapter2.js):
// 1-7 the southern villages (boss: the fishing village), 8-14 up the west to the iron mine (boss), 15-20 the east and north roads into the
// central Yellow Turban camp (final boss). Old 6-stage preview layout: backup/ch2_before/regions.js.
const Z = (no, name, th, type, x, y, landTh, extra) => Object.assign({ id: 'zs' + no, no, name, th, type, x, y, level: 'ch2_' + String(no).padStart(2, '0'), landTh }, extra || null);
REGIONS.zs = {
  id: 'zs', name: 'Zhongshan', th: 'แคว้นจงซาน', bg: 'bg/region_2',
  places: [
    { id: 'zs_home', home: true, name: 'Anxi County Office', th: 'ที่ว่าการอำเภออันฮี', type: 'city', x: 0.715, y: 0.395, landTh: 'เมืองกำแพงอันฮี ที่มั่นใหม่ของเล่าปี่ในแคว้นจงซาน', story: 'เล่าปี่จะรับตรานายอำเภอได้เมื่อกวาดล้างโจรผ้าเหลืองและเชื้อซอมบี้ให้หมดทั้งแคว้น · 20 ด่าน · บอส 3 แห่ง' },
    // ---- the villages
    Z(1, 'Anxi City Gate', 'ประตูเมืองอันฮี', 'fort', 0.655, 0.50, 'โจรผ้าเหลืองซุ่มโจมตีหน้าประตูเมืองในวันรับตำแหน่ง'),
    Z(2, 'Stone Bridge', 'สะพานหินข้ามแม่น้ำ', 'bridge', 0.53, 0.54, 'โจรตัดทางสะพานไปหมู่บ้านทางใต้'),
    Z(3, 'Market Village', 'หมู่บ้านตลาดนัด', 'market', 0.47, 0.745, 'สายลับผ้าเหลืองปลอมตัวเป็นพ่อค้าแม่ค้า'),
    Z(4, 'Red Shrine', 'ศาลเจ้าแดง', 'temple', 0.665, 0.84, 'ศพหลังศาลเจ้าลุกขึ้นมาเดิน'),
    Z(5, 'Anxi Watchtower', 'หอสังเกตการณ์อันฮี', 'watchtower', 0.69, 0.64, 'ยึดหอคืนจากโจร มองเห็นทั้งแคว้น'),
    Z(6, 'Water Wheel Paddies', 'นาข้าวกังหันน้ำ', 'farm', 0.27, 0.71, 'ศพเดินอยู่กลางนาทั้งคืน'),
    Z(7, 'Fishing Village', 'หมู่บ้านชาวประมง', 'boss', 0.20, 0.44, 'หมู่บ้านริมแม่น้ำที่ถูกฝูงศพยึด', { boss: 'เตียวก๊ก เตียวโป้ เตียวเหลียง · สามพี่น้องคืนชีพ · มีการประลอง' }),
    // ---- the iron mine
    Z(8, 'Waterfall Trail', 'ทางน้ำตก', 'pass', 0.12, 0.27, 'คนงานที่หนีจากเหมืองบอกทางขึ้นเขา'),
    Z(9, 'Riverside Woods', 'ป่าริมแม่น้ำ', 'pass', 0.31, 0.37, 'โครงกระดูกเฝ้าทางเสบียงเข้าเหมือง'),
    Z(10, 'Salt & Dye Works', 'โรงเกลือและย้อมผ้า', 'mill', 0.51, 0.19, 'โจรเทน้ำเขียวลงถังย้อม'),
    Z(11, 'Mine Road', 'ทางขึ้นเหมือง', 'pass', 0.42, 0.135, 'ทางแคบ หม้อไฟถูกขว้างลงมาจากผา'),
    Z(12, 'Cart Track', 'รางเกวียนแร่', 'camp', 0.345, 0.17, 'ชาวบ้านถูกล่ามโซ่ลากเกวียนแร่'),
    Z(13, 'Collapsed Tunnel', 'อุโมงค์ถล่ม', 'pass', 0.20, 0.17, 'คนงานที่ตายในอุโมงค์ลุกขึ้นมาแล้ว'),
    Z(14, 'Anxi Iron Mine', 'เหมืองเหล็กอันฮี', 'boss', 0.28, 0.105, 'เหมืองในหน้าผา รังของจิวฉอง', { boss: 'จิวฉอง · ขุนพลผ้าเหลือง + สามพี่น้องเตียว · มีการประลอง' }),
    // ---- the central camp
    Z(15, 'Pottery Kiln Yard', 'ลานเตาเผา', 'forge', 0.84, 0.18, 'ที่ทำไหน้ำเขียวของพวกโจร'),
    Z(16, 'Terrace Fields', 'นาขั้นบันไดตะวันออก', 'farm', 0.75, 0.25, 'ธงเหลืองขึ้นเต็มนา'),
    Z(17, 'North Road', 'ถนนสายเหนือ', 'pass', 0.625, 0.27, 'ทัพทั้งเป็นและตายเต็มถนน'),
    Z(18, 'Green River Bank', 'ริมแม่น้ำสีเขียว', 'camp', 0.60, 0.36, 'ท่อไม้ปล่อยน้ำเขียวลงแม่น้ำ'),
    Z(19, 'Camp Gate', 'ประตูค่ายโจร', 'fort', 0.50, 0.435, 'อีลิตของนางเฝ้าประตูทั้งหมด'),
    Z(20, 'Yellow Turban Camp', 'ค่ายกลางโจรผ้าเหลือง', 'boss', 0.46, 0.33, 'ค่ายธงเหลืองกลางแคว้น ฐานสุดท้าย', { boss: 'ซิหลง · ขวานใหญ่ในหมอกเขียว + บอสทุกตัว · มีการประลอง' }),
  ],
};

// Chapter 1 (user 2026-10-25, game/chapter1.js): every Jizhou stage is a march level ch1_01..ch1_20 (20 since 2026-10-29), opened one by one.
for (const q of REGIONS.ji.places) if (q.no) q.level = 'ch1_' + String(q.no).padStart(2, '0');

/** The ordered stage list of a region (1..30). */
export function regionStages(id) { const R = REGIONS[id]; return R ? R.places.filter((p) => p.no).sort((a, b) => a.no - b.no) : []; }
