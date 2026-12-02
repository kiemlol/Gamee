// BITMON CHARACTERS b001..b020 (user 2026-11-17: "เอาพวกนี้ใส่ในสามก๊กทำเป็นตัวละครขึ้นมา b001", "ให้เดิน 8 ทิศ").
// The 20 Bitmon of the Bitmonster Arena art run become playable characters of the main game. Art comes from
// Bitmon/docs/design/*_anim/frames through tools/bitmon_import.py:
//   heroes/b0NN_0..3      the 4 battle poses (idle / run / ready / strike)
//   anim/b0NN/walk_0..6   the side walk, like every other hero
//   anim/b0NN/<dir>_walk_0..6   the 8-direction walk (e w ne nw se sw n s), from the 4 drawn views + their mirrors
// One shared kit (game/abilities_bitmon.js): bite + a skill and an ult that each have 3 LOOKS to choose from
// (stats.skill.style / stats.ult.style = 1 | 2 | 3). Colours come from `fx`, the sound from `element`.
// Local test characters for now (unlock 'test'), not in the hero database.
const EL = {
  // element: [main, core, alt, dark] + the hero card colour
  earth: [['#c08a3e', '#ffeec0', '#e8c070', '#3a2410'], '#8a6a3a'],
  water: [['#3aa0ff', '#eaf6ff', '#8ad8ff', '#0a2a4a'], '#2f7fc0'],
  wind: [['#5fe0c0', '#f0fffa', '#b8ffe8', '#0a3a30'], '#3fae95'],
  fire: [['#ff6a2a', '#fff0c8', '#ffb04a', '#4a1004'], '#c4502a'],
  bug: [['#b8d83a', '#f6ffd8', '#e0ff8a', '#2a3a08'], '#8aa32c'],
  metal: [['#9fb4c8', '#ffffff', '#d8e6f0', '#1c2630'], '#7d8fa0'],
  ice: [['#7fd8f0', '#f2ffff', '#c8f4ff', '#0d3345'], '#5aa8c0'],
  thunder: [['#ffd21a', '#fffbe0', '#fff07a', '#4a3a00'], '#c8a414'],
  light: [['#ffd87a', '#ffffff', '#fff0c0', '#4a3a10'], '#d8b45a'],
  dark: [['#9a7ad8', '#efe6ff', '#c8b0ff', '#1a1030'], '#6f55a0'],
};
// id, English name, Thai name, element, hp, and THE FOUR MOVES this Bitmon uses (game/abilities_bitmon.js MOVES):
// [skill (Mouse2), E, R, ult]. Every row is a different mix, so no two monsters fight alike (user 2026-11-17:
// "ออกแบบสกิลแต่ละตัวมาแทบจะเหมือนกันหมด ... ทำให้มันต่างกันเหมือนบอสใหม่คนละตัว").
const DES = [
  ['b001', 'Mudmon', 'มัดมอน', 'earth', 128, ['thorns', 'rockfall', 'dashcrack', 'rainbow']],   // its own set (user 2026-11-17)
  ['b002', 'Rocmon', 'ร็อคมอน', 'earth', 132, ['leapslam', 'stonewall', 'hornram', 'landslide']],   // its own set (user 2026-11-17)
  ['b003', 'Pukomon', 'ปูโกะมอน', 'water', 120, ['bubbleshot', 'bubbleheal', 'waterstream', 'waterprison']],   // its own set
  ['b004', 'Inkmon', 'อิงค์มอน', 'water', 112, ['inkspray', 'mistcloud', 'waterbomb', 'bubblebeam']],   // its own set
  ['b005', 'Pandamon', 'แพนด้ามอน', 'wind', 124, ['seedtrap', 'leafwind', 'windguard', 'greenbeam']],   // its own set
  ['b006', 'Puimon', 'ปุยมอน', 'wind', 108, ['trioseek', 'prismburst', 'windspike', 'rainbowfall']],   // its own set
  ['b007', 'Flamon', 'เฟลมอน', 'fire', 116, ['beam', 'spray', 'orbit', 'meteor']],
  ['b008', 'Embimon', 'เอ็มบิมอน', 'fire', 118, ['firebreath', 'flameburst', 'fireorb', 'embersky']],   // its own set
  ['b009', 'Beetmon', 'บีทมอน', 'bug', 130, ['pillars', 'orbit', 'spray', 'ring']],
  ['b010', 'Burnmon', 'เบิร์นมอน', 'bug', 126, ['spray', 'nova', 'pillars', 'meteor']],
  ['b011', 'Spikmon', 'สไปค์มอน', 'metal', 122, ['pillars', 'orbit', 'beam', 'rain']],
  ['b012', 'Krawmon', 'คราวมอน', 'metal', 136, ['orb', 'ring', 'nova', 'meteor']],
  ['b013', 'Frosmon', 'ฟรอสมอน', 'ice', 118, ['beam', 'zone', 'wisps', 'rain']],
  ['b014', 'Teromon', 'เทโรมอน', 'ice', 110, ['wisps', 'spray', 'orbit', 'zone']],
  ['b015', 'Zapmon', 'แซปมอน', 'thunder', 112, ['chain', 'nova', 'wisps', 'ring']],
  ['b016', 'Rexmon', 'เร็กซ์มอน', 'thunder', 126, ['beam', 'chain', 'orbit', 'meteor']],
  ['b017', 'Lumon', 'ลูมอน', 'light', 114, ['wisps', 'orbit', 'beam', 'zone']],
  ['b018', 'Tygmon', 'ไทก์มอน', 'light', 128, ['spray', 'nova', 'chain', 'ring']],
  ['b019', 'Dakmon', 'ดาร์คมอน', 'dark', 116, ['chain', 'zone', 'wisps', 'rain']],
  ['b020', 'Nokmon', 'น็อคมอน', 'dark', 130, ['orb', 'pillars', 'nova', 'zone']],
];
const EL_TH = { earth: 'ดิน', water: 'น้ำ', wind: 'ลม', fire: 'ไฟ', bug: 'แมลง', metal: 'เหล็ก', ice: 'น้ำแข็ง', thunder: 'สายฟ้า', light: 'แสง', dark: 'มืด' };
// a move's Thai word + the element's Thai noun: "เสา" + "ปฐพี" -> "เสาปฐพี"
const MOVE_TH = { thorns: 'หนาม', rockfall: 'ฝนหิน', dashcrack: 'พุ่งแยก', rainbow: 'อมตะสีรุ้ง', bolt: 'ลูก', orb: 'ก้อน', beam: 'ลำ', pillars: 'เสา', nova: 'ระเบิด', wisps: 'ดวงไล่', orbit: 'วงล้อม', chain: 'สายโยง', spray: 'ฝอย', meteor: 'อุกกาบาต', rain: 'ฝน', zone: 'เขต', ring: 'คลื่น' };
const EL_NOUN = { earth: 'ปฐพี', water: 'วารี', wind: 'วายุ', fire: 'อัคคี', bug: 'พิษแมลง', metal: 'เหล็กกล้า', ice: 'เหมันต์', thunder: 'อัสนี', light: 'รัศมี', dark: 'โมหะ' };
// a few moves carry their own full name instead of "<move word><element noun>"
const NAME_OWN = { thorns: 'หนามปฐพี', rockfall: 'ฝนหินใส', dashcrack: 'พุ่งแยกแผ่นดิน', rainbow: 'อมตะสีรุ้ง',
  rollrock: 'ศิลากลิ้ง', leapslam: 'ทุบปฐพี',
  tidewave: 'คลื่นวารี', bubblestorm: 'ฟองวารี', waterjet: 'สายน้ำทะลวง', whirlpool: 'วังวนวารี',
  bubbleshot: 'ฟองรัวพิฆาต', bubbleheal: 'ฟองวารีศักดิ์สิทธิ์', watercage: 'กรงวังน้ำวน',
  waterblades: 'ใบมีดวารี', waterprison: 'คุกวารี', waterdragon: 'มังกรวารี', watersweep: 'กวาดวารี', tidalwave: 'มหาคลื่นวารี', rainfall: 'ห่าฝนวารี', watergeyser: 'น้ำพุวารี', waterlance: 'หอกวารี', waterstream: 'สายธารวารี', seedtrap: 'เมล็ดพันธนาการ', leafwind: 'วายุใบไม้', windguard: 'โล่วายุเขียว', greenbeam: 'ลำแสงพฤกษา', inkspray: 'พ่นหมึกมรณะ', mistcloud: 'ม่านละอองพิษ', waterbomb: 'ระเบิดวารี', bubblebeam: 'ลำวารีฟองรุ้ง', stonewall: 'กำแพงศิลา', hornram: 'เขาชนทลาย', landslide: 'หินถล่มภูผา', trioseek: 'สามแสงไล่ล่า', prismburst: 'แฉกแสงเจ็ดสี', lighttornado: 'ทอร์นาโดแสง', windspike: 'หนามวายุเรืองแสง', firebreath: 'ลมหายใจเพลิง', flameburst: 'เพลิงระเบิดรอบกาย', fireorb: 'ลูกไฟใสระเบิด', embersky: 'ฟ้าเปลี่ยนสีเพลิง', rainbowfall: 'ผงแสงสีรุ้ง' };
const moveName = (mv, el) => NAME_OWN[mv] || (MOVE_TH[mv] + EL_NOUN[el]);
// what each move does (the numbers every Bitmon shares; the MIX is what makes each monster different)
const MOVE_STATS = {
  bolt: { dmg: 12, rate: 0.5, speed: 820, range: 560 },
  orb: { cd: 7, dmg: 30, speed: 620, range: 620, pierce: 3 },
  beam: { cd: 8, dmg: 34, range: 620, width: 110 },
  pillars: { cd: 7, dmg: 26, range: 480, width: 120, n: 3 },
  nova: { cd: 9, dmg: 34, r: 240, knockback: 120 },
  wisps: { cd: 10, dmg: 22, n: 3, speed: 620, life: 2.2, turn: 5 },
  orbit: { cd: 12, dmg: 18, n: 4, r: 150, dur: 6, spin: 3, gap: 0.6 },
  chain: { cd: 9, dmg: 24, n: 4, r: 300 },
  spray: { cd: 8, dmg: 14, n: 7, spread: 60, speed: 780, range: 460 },
  meteor: { dmg: 70, r: 190, fall: 0.75, knockback: 140, stun: 0.4 },
  rain: { dmg: 28, r: 260, dur: 2.4, shards: 14, hitR: 90 },
  zone: { dmg: 16, r: 230, dur: 6, tick: 0.5, slow: 0.35 },
  ring: { dmg: 60, r: 420, dur: 0.7, knockback: 150, stun: 0.6 },
  // MUDMON's own four (b001)
  thorns: { cd: 7, dmg: 26, n: 7, range: 420, spread: 70, hitR: 72 },
  rockfall: { cd: 9, dmg: 30, n: 6, r: 230, hitR: 90 },
  dashcrack: { cd: 11, dmg: 40, r: 190, dur: 0.55, laps: 1.25, knockback: 90 },
  rainbow: { dmg: 55, dur: 10, gap: 0.5, speedUp: 0.5, knockback: 120 },
  // ROCMON's own four (b002)
  rollrock: { cd: 8, dmg: 32, range: 560, hitR: 70, dur: 0.85, knockback: 110 },
  leapslam: { cd: 9, dmg: 52, r: 300, charge: 1, rise: 0.42, high: 260, hop: 180, knockback: 170, stun: 0.5 },
  // PUKOMON's own four (b003)
  tidewave: { cd: 8, dmg: 34, range: 520, width: 240, dur: 0.6, knockback: 150 },
  bubblestorm: { cd: 10, dmg: 20, n: 9, r: 230, hitR: 90 },
  waterjet: { cd: 7, dmg: 32, range: 620, width: 110 },
  whirlpool: { dmg: 20, r: 300, dur: 5, tick: 0.6, pull: 190 },
  bubbleshot: { cd: 5, dmg: 16, n: 6, gap: 0.07, speed: 760, range: 560, spread: 0.22 },
  bubbleheal: { cd: 14, dmg: 18, n: 9, r: 230, hitR: 90, healPct: 0.01 },
  watercage: { dmg: 22, r: 300, dur: 5, tick: 0.7, hold: 420, wall: 190 },
  waterblades: { cd: 7, dmg: 30, n: 3, range: 620, speed: 1150, life: 0.55, fan: 0.26, curve: 0.9, knockback: 60 },
  waterprison: { dmg: 24, r: 320, n: 5, mark: 0.7, hold: 3.2, cellR: 120 },
  waterdragon: { cd: 7, dmg: 32, range: 640, life: 0.7, knockback: 70 },
  watersweep: { cd: 7, dmg: 30, range: 520, arc: 1.5, dur: 0.55, knockback: 90 },
  tidalwave: { dmg: 46, range: 1100, width: 520, dur: 1.1, high: 300, push: 420, knockback: 120 },
  rainfall: { dmg: 18, r: 340, dur: 3.4, tick: 0.5 },
  watergeyser: { cd: 7, dmg: 28, n: 5, range: 560, hitR: 86, high: 230, knockback: 70 },
  waterlance: { cd: 7, dmg: 30, n: 5, charge: 0.3, gap: 0.06, fan: 0.1, speed: 1500, range: 700, knockback: 70 },
  waterstream: { cd: 7, dmg: 30, n: 5, gap: 0.08, spread: 0.12, speed: 1150, range: 680, knockback: 60 },
  // PANDAMON's own four (b005)
  seedtrap: { cd: 8, dmg: 34, n: 3, r: 86, range: 420, spread: 90, fly: 0.42, dur: 12, hold: 2, steal: 0.6, weak: 0.5, weakFor: 4 },
  leafwind: { cd: 7, dmg: 32, range: 600, width: 150, dur: 0.6, knockback: 80 },
  windguard: { cd: 14, dur: 8, speedUp: 0.45, aspd: 0.25, armor: 0.25 },
  greenbeam: { dmg: 30, range: 900, width: 150, dur: 1.4, arc: 0.2, gap: 0.2 },
  // INKMON's own four (b004)
  inkspray: { cd: 6, dmg: 15, n: 8, gap: 0.045, spread: 0.5, speed: 700, range: 480 },
  mistcloud: { cd: 12, dmg: 14, r: 250, dur: 4, tick: 0.55 },
  waterbomb: { cd: 9, dmg: 40, r: 220, fall: 0.5, wet: 5, knockback: 90 },
  bubblebeam: { dmg: 26, range: 760, dur: 1.6, arc: 0.3, gap: 0.25 },
  stonewall: { cd: 12, dmg: 20, n: 5, width: 420, range: 230, dur: 5, gap: 0.7 },
  hornram: { cd: 9, dmg: 44, range: 300, hitW: 130, knockback: 170, stun: 0.4 },
  landslide: { dmg: 34, n: 14, range: 900, band: 420, dur: 1.6, roll: 1.1 },
  // PUIMON's own four (b006)
  trioseek: { cd: 6, dmg: 14, n: 3, speed: 620, life: 2.4, turn: 6 },
  prismburst: { cd: 9, dmg: 26, n: 10, spread: 2.5, speed: 620, range: 520, size: 1.6 },
  lighttornado: { cd: 13, dmg: 20, r: 190, high: 320, dur: 3, tick: 0.4, pull: 150 },
  windspike: { cd: 10, dmg: 30, n: 7, range: 460, high: 150, hitR: 76, gap: 0.055, knockback: 70 },
  // EMBIMON's own four (b008)
  firebreath: { cd: 12, dmg: 16, dur: 5, range: 420, arc: 0.55, tick: 0.3, dps: 8 },
  flameburst: { cd: 9, dmg: 44, r: 250, knockback: 140, dps: 10 },
  fireorb: { cd: 8, dmg: 48, r: 210, range: 560, speed: 620, size: 50, knockback: 110, dps: 9 },
  embersky: { dmg: 20, dur: 8, tick: 0.7, dps: 12 },
  rainbowfall: { dmg: 42, n: 16, r: 330, dur: 2.2, hitR: 100, dust: 2.4 },
};
const MOVE_DESC = {
  orb: 'ก้อนธาตุหนักพุ่งไป 620 px ทะลุได้ 3 ตัว: 30 ดาเมจ',
  beam: 'ลำธาตุยิงเป็นเส้นตรง 620 px ทะลุทุกตัว: 34 ดาเมจ',
  pillars: 'เสาธาตุผุดขึ้นจากพื้น 3 ต้น: ต้นละ 26 ดาเมจ',
  nova: 'ระเบิดธาตุรอบตัว (รัศมี 240): 34 ดาเมจ ผลักกระเด็น',
  wisps: 'ดวงธาตุ 3 ดวงวิ่งไล่ศัตรูที่ใกล้ที่สุด: ดวงละ 22 ดาเมจ',
  orbit: 'ใบธาตุ 4 ใบหมุนรอบตัว 6 วินาที: ใครเข้าใกล้โดน 18 ดาเมจ',
  chain: 'สายธาตุกระโดดต่อกัน 4 ตัว: ตัวละ 24 ดาเมจ',
  spray: 'พ่นธาตุเป็นรูปพัด 7 นัด: นัดละ 14 ดาเมจ',
  meteor: 'ก้อนธาตุยักษ์ร่วงใส่จุดที่เล็ง (รัศมี 190): 70 ดาเมจ + สตัน',
  rain: 'สะเก็ดธาตุตกใส่พื้นที่ 2.4 วินาที: 14 ลูก ลูกละ 28 ดาเมจ',
  zone: 'วงเวทธาตุ 6 วินาที: 16 ดาเมจทุก 0.5 วิ + ช้าลง 35%',
  ring: 'คลื่นธาตุแผ่ออก 420 px: 60 ดาเมจ กระเด็น + สตัน',
  thorns: 'หนามดินจางๆ เรืองแสงแทงขึ้นจากพื้นเป็นแนวพัด 7 ต้น: ต้นละ 26 ดาเมจ',
  rockfall: 'ก้อนหินใสเรืองแสง 6 ก้อนร่วงใส่พื้นที่ (รัศมี 230): ก้อนละ 30 ดาเมจ',
  dashcrack: 'พุ่งเร็วเป็นวงรอบตัว แผ่นดินแตกตามทาง: 40 ดาเมจ (พุ่งอยู่ตีไม่โดน)',
  rainbow: 'ตัวเรืองแสงสีรุ้ง อมตะ 10 วินาที วิ่งเร็วขึ้น ชนศัตรูแรง 55 ดาเมจ',
  rollrock: 'ก้อนศิลากลิ้งไปข้างหน้า 560 px ทับทุกตัวที่ขวาง แล้วระเบิดท้ายทาง: 32 ดาเมจ',
  leapslam: 'ชาร์จเรืองแสง 1 วินาที แล้วกระโดดทุบพื้น (รัศมี 300) พื้นแตกเป็นรอย: 52 ดาเมจหมู่ + สตัน',
  tidewave: 'กำแพงน้ำเรืองแสงกลิ้งไปข้างหน้า 520 px ผลักศัตรูกระเด็น: 34 ดาเมจ',
  bubblestorm: 'ฟองน้ำเรืองแสง 9 ลูกลอยขึ้นรอบตัวแล้วแตกทีละลูก: ลูกละ 20 ดาเมจ',
  waterjet: 'ลำน้ำแรงดันสูงเป็นริบบิ้นแสงทะลุแนวตรง 620 px: 32 ดาเมจ',
  whirlpool: 'เปิดวงเวทวังน้ำวน 5 วินาที ดูดศัตรูเข้ากลาง: 20 ดาเมจทุก 0.6 วิ + ช้าลง',
  bubbleshot: 'ยิงฟองน้ำเรืองแสงรัวๆ 6 ลูกตามทิศที่เล็ง: ลูกละ 16 ดาเมจ',
  bubbleheal: 'ฟองหลากสีลอยรอบตัว: ล้างสถานะผิดปกติของพวกพ้อง + ฟื้นเลือด 1% และระเบิดใส่ศัตรู 18 ดาเมจ',
  watercage: 'กำแพงน้ำวนปิดล้อมพื้นที่ 5 วินาที ศัตรูในวงออกไม่ได้: 22 ดาเมจทุก 0.7 วิ + ช้าลง',
  waterblades: 'ใบมีดน้ำเสี้ยว 3 ใบบินโค้งออกไปตามทิศที่เล็ง ตัดทะลุศัตรู: ใบละ 30 ดาเมจ',
  waterprison: 'วงเวทเปิดใต้ศัตรูสูงสุด 5 ตัว แล้วขังในฟองน้ำ 3.2 วินาที ขยับไม่ได้: 24 ดาเมจทุก 0.5 วิ',
  waterdragon: 'มังกรน้ำเลื้อยพุ่งไปตามทิศที่เล็ง ฟาดทุกตัวที่ขวาง: 32 ดาเมจ',
  watersweep: 'ลำน้ำกวาดเป็นพัดจากซ้ายไปขวา โดนทุกตัวในแนวกวาด: 30 ดาเมจ',
  tidalwave: 'คลื่นยักษ์กวาดทั้งสนาม พัดศัตรูถอยไปด้วย: 46 ดาเมจ',
  rainfall: 'ห่าฝนตกคลุมพื้นที่กว้าง 3.4 วินาที: 18 ดาเมจทุก 0.5 วิ + ช้าลง',
  watergeyser: 'น้ำพุพุ่งขึ้นจากพื้นทีละต้น 5 ต้นเป็นแนวตามทิศเล็ง: ต้นละ 28 ดาเมจ',
  waterlance: 'หอกน้ำเรืองแสง 5 เล่มก่อตัวรอบตัวแล้วยิงรัวตามทิศเล็ง: เล่มละ 30 ดาเมจ',
  waterstream: 'สายน้ำใสเรืองแสงพุ่งรัว 5 ระลอกตามทิศเล็ง ปลายแตกเป็นละออง: ระลอกละ 30 ดาเมจ',
  seedtrap: 'โยนเมล็ดเรืองแสง 3 เมล็ดไปลงจุดที่เมาส์เล็ง ศัตรูเหยียบติดกับ 2 วินาที ดูดเลือดให้เรา และดาเมจของมันเหลือครึ่งเดียว 4 วินาที: 34 ดาเมจ',
  leafwind: 'ลมหอบใบไม้เรืองแสงพุ่งใส่เป้าหมาย: 32 ดาเมจ ผลักกระเด็น',
  windguard: 'โล่พลังเขียวเรืองแสงคลุมตัว 8 วินาที: เร็วขึ้น 45% ตีเร็วขึ้น 25% และรับดาเมจน้อยลง 25%',
  greenbeam: 'ลำแสงพลังสีเขียวพุ่งยาว 900 px ต่อเนื่อง 1.4 วินาที: 30 ดาเมจทุก 0.2 วิ',
  inkspray: 'พ่นหมึกดำเรืองแสงม่วง 8 ก้อนใส่ศัตรู ติดตาบอด + ทิ้งคราบหมึกบนพื้น: ก้อนละ 15 ดาเมจ',
  mistcloud: 'พ่นละอองน้ำกับควันพิษรอบตัว 4 วินาที (รัศมี 250): 14 ดาเมจทุก 0.55 วิ + ติดพิษ + ช้าลง',
  waterbomb: 'ขว้างระเบิดน้ำลงพื้นที่เล็ง ระเบิดเป็นวงแสง ศัตรูติดสถานะเปียก 5 วินาที: 40 ดาเมจ',
  bubblebeam: 'ลำน้ำผสมฟองหลากสีพุ่งใส่เป้าหมายต่อเนื่อง 1.6 วินาที: 26 ดาเมจทุก 0.25 วิ',
  stonewall: 'กำแพงศิลา 5 แผ่นผุดขึ้นขวางหน้า 5 วินาที: ใครโดนกำแพง 20 ดาเมจ',
  hornram: 'พุ่งเขาชน 300 px กระเด็นไกล + สตัน พื้นแตกตรงที่หยุด: 44 ดาเมจ',
  landslide: 'หินถล่มทั้งแนว 14 ก้อนกลิ้งข้ามสนาม: ก้อนละ 34 ดาเมจ',
  trioseek: 'ดวงแสง 3 ดวง ฟ้า-ขาว-เขียว วิ่งไล่ศัตรูที่ใกล้ที่สุดเอง ดาเมจเบา: ดวงละ 14 ดาเมจ',
  prismburst: 'ระเบิดก้อนแสงใหญ่หลากสี 10 ก้อนเป็นแฉกออกไปรอบหน้า: ก้อนละ 26 ดาเมจ',
  lighttornado: 'ทอร์นาโดแสงหมุนพุ่งขึ้นที่จุดเล็ง 3 วินาที ดูดศัตรูเข้ากลาง: 20 ดาเมจทุก 0.4 วิ',
  windspike: 'หนามลมเรืองแสง 7 ต้นแทงขึ้นมาจากพื้นไล่เป็นแนวตามทิศที่เล็ง พื้นแตกตรงที่มันโผล่: ต้นละ 30 ดาเมจ ดีดลอย',
  firebreath: 'พ่นไฟเรืองแสงเป็นรูปพัดต่อเนื่อง 5 วินาที หันตามที่เล็ง: 16 ดาเมจทุก 0.3 วิ + ติดไฟ',
  flameburst: 'เพลิงระเบิดรอบตัว (รัศมี 250): 44 ดาเมจ กระเด็นไกล + ติดไฟ 3 วินาที',
  fireorb: 'ลูกไฟใสๆ จางๆ พุ่งไปลงจุดที่เล็งแล้วระเบิดออก (รัศมี 210): 48 ดาเมจ + ติดไฟ',
  embersky: 'เปลี่ยนสภาพอากาศทั้งสนาม 8 วินาที ฟ้าแดงและมีละอองไฟเรืองแสงแดง-ส้ม-เหลืองโปรยลงมา: 20 ดาเมจทุก 0.7 วิ + ติดไฟ',
  rainbowfall: 'ผงแสงสีรุ้ง 3 สีร่วงลงมากระแทกพื้น 16 จุด แล้วเหลือละอองเรืองแสงบนพื้น: จุดละ 42 ดาเมจ',
};

// EVERY BITMON IS A SPELLCASTER that throws its own element, with FOUR skills: Mouse2, E, R and the ult on Q.
// a Bitmon may carry its OWN fx colours (so two monsters of one element never look alike)
const OWN_FX = { b002: { main: '#e06a2a', core: '#ffe8c0', alt: '#ffb04a', dark: '#3a1408' } };
export const BITMON_HEROES = {};
for (const [id, name, th, el, hp, mv] of DES) {
  const [[main, core, alt, dark], body] = EL[el];
  const [mSkill, mE, mR, mUlt] = mv;
  const st = (m) => Object.assign({}, MOVE_STATS[m]);
  BITMON_HEROES[id] = {
    id, class: 'mage', attackType: 'ranged', kitId: 'bitmon', test: true, element: el,
    moves: { basic: 'bolt', skill: mSkill, skill3: mE, skill4: mR, ult: mUlt },
    name, th, title: 'Bitmon \u00b7 ' + EL_TH[el], role: 'Magic / Bitmon',
    desc: th + ' (' + name + ') บิทมอนธาตุ' + EL_TH[el] + ' ร่ายเวทธาตุของตัวเอง เดิน 4 ทิศ',
    trait: { id: 'bitmon_' + el, name: 'Bitmon ' + el, desc: 'Bitmon of ' + el + ': +8% damage.', dmg: 0.08 },
    hp, speed: 250,
    basic: 'bitmon_basic', skill: 'bitmon_skill', skill3: 'bitmon_skill3', skill4: 'bitmon_skill4', ult: 'bitmon_ult',
    basicName: moveName('bolt', el), basicDesc: 'ยิงลูกเวท' + EL_NOUN[el] + 'ไปข้างหน้า 560 px: 12 ดาเมจ',
    skillName: moveName(mSkill, el), skillDesc: MOVE_DESC[mSkill], skillCd: MOVE_STATS[mSkill].cd || 8,
    skill3Name: moveName(mE, el), skill3Desc: MOVE_DESC[mE], skill3Cd: MOVE_STATS[mE].cd || 9,
    skill4Name: moveName(mR, el), skill4Desc: MOVE_DESC[mR], skill4Cd: MOVE_STATS[mR].cd || 10,
    ultName: moveName(mUlt, el), ultDesc: MOVE_DESC[mUlt],
    stats: { basic: st('bolt'), skill: st(mSkill), skill3: st(mE), skill4: st(mR), ult: st(mUlt) },
    muzzle: { x: 0.5, y: 0.55 }, botRange: 480, ultTarget: mUlt !== 'ring',
    windup: { basic: 0.07, skill: 0.12, ult: 0.2 },
    fx: Object.assign({ main, core, alt, dark, gold: alt, peach: core }, OWN_FX[id] || null),
    icons: { skill: 'icons/kongrong_skill', ult: 'icons/kongrong_ult' },   // placeholder until the Bitmon icons are drawn
    sprite: 'heroes/' + id, height: 86, color: body, lightColor: core, projColor: core,
    unlock: 'test',
  };
}
export const BITMON_MOVE_STATS = MOVE_STATS;   // tools/bitmon_shots.mjs shoots one option at a time
export const BITMON_ORDER = DES.map((d) => d[0]);
/** The walk frames of a Bitmon: dir = e|w|ne|nw|se|sw|n|s, i = 0..6 (anim/<id>/<dir>_walk_<i>).
 *  EIGHT WAYS from the four drawn views (user 2026-11-17 "ให้มีเดินเฉียง ทำได้"): the side view walks east (mirrored for west),
 *  the 3/4-towards-camera view walks south-east / south-west (and straight south), the 3/4-away view walks north-east /
 *  north-west, and the back view walks north. Mirrors give the left-hand halves, so each one really faces where it goes. */
export const BITMON_DIRS = ['e', 'w', 'ne', 'nw', 'se', 'sw', 'n', 's'];
export function bitmonWalkFrame(id, dir, i) { return `anim/${id}/${BITMON_DIRS.includes(dir) ? dir : 'e'}_walk_${((i % 7) + 7) % 7}`; }
/** Which of the eight ways a movement angle is (screen radians: x right, y DOWN, so sin > 0 comes towards the camera). */
export function bitmonDirOf(angle) {
  const a = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2), i = Math.round(a / (Math.PI / 4)) % 8;
  return ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'][i];
}
