// THE 24 MINIBOSSES IN 6 TIERS (user 2026-11-04). Tier lists and the levels are the user's; the orange cat nb_29 in tier 6 confirmed by the user ("ใช่ แมวส้ม"), the staff monkey stays in tier 4.
// "ระดับ 1 เจอตั้งแต่เลเวล 1 ... ระดับ 2 เลเวล 5 อีเว้นอาจจะมีให้หาไอเทมไปให้ชาวบ้าน ... ระดับ 3 ก็เลเวล 10 15 20 25 ตามลำดับ ค่อยๆปลดอีเว้น ออกแบบเลย": each tier opens a new kind of quest, the steps below are my design.
// A quest runs once per boss. After it, the boss comes back at random (game/mini_hunt.js).
export const MINI_TIERS = [
  { level: 1, bosses: [102, 123, 13, 3], plan: ['clue', 'clue'], extraClue: true },   // follow the tracks 2-3 times
  { level: 5, bosses: [85, 125, 39, 28], plan: ['clue', 'fee'], fee: { gold: 150, silver: 60 } },   // help the villagers with money (user 2026-11-08: no more items to find, pay Gold or Silver instead)
  { level: 10, bosses: [12, 52, 151, 26], plan: ['clue', 'gold'], gold: 300 },   // pay a guide
  { level: 15, bosses: [64, 140, 2, 5], plan: ['path', 'gold'], gold: 600 },   // read the signs, pick the road
  { level: 20, bosses: [1, 10, 66, 55], plan: ['path', 'fee'], fee: { gold: 800, silver: 300 } },
  { level: 25, bosses: [61, 29, 14, 83], plan: ['path', 'fee', 'gold'], gold: 1000, fee: { gold: 800, silver: 300 } },
];
export const MINI_TIER_OF = Object.fromEntries(MINI_TIERS.flatMap((t, i) => t.bosses.map((n) => ['nb_' + n, i])));

// The words. {boss} = the boss's Thai name. Tier 1 has its own lines for each boss, the others share these.
// Pictures (user 2026-11-04: "ควรวาดภาพใหม่ อีเว้นที่เป็นชาวบ้านมาแจ้งข่าวต่างๆ"; assets/src/monster_notice/news): tier 1 opens on its own boss's signs, the rest share these.
const ART = (k) => 'event/mnews_' + k;
export const CLUE_ART = [ART('news'), ART('tracks'), ART('tea')];
const T1_ART = { 102: ART('frog'), 123: ART('bear'), 13: ART('deer'), 3: ART('honey') };
const T1 = {
  102: ['ชาวบ้านบ่นว่าไม่ได้นอนมาสามคืน มีเสียงร้องก้องจากทางบ่อน้ำตลอดทั้งคืน แถมมีรอยเท้าพังผืดเปียกๆ กลางหมู่บ้าน ลองตามไปดูไหม', 'รอยเท้าเปียกพาเรามาตามทาง เสียงร้องดังขึ้นเรื่อยๆ มีใครสักคนทิ้งเสื้อฟางเก่าไว้ข้างทางด้วย', 'คนขายชาบอกว่าเห็นอะไรตัวเขียวใหญ่กระโดดข้ามรั้วไปเมื่อเช้านี้ ไปทางเนินเขาข้างหน้านี่เอง'],
  123: ['คนตัดไม้พาเราไปดูต้นไม้ใหญ่ที่ถูกตัดเรียบทั้งแถว ไม่มีรอยขวานซ้ำเลยสักรอย มีแค่รอยเท้าหมีขนาดใหญ่ลึกลงไปในดิน ลองตามไปดูไหม', 'ตามรอยมาจนเจอท่อนไม้ถูกตัดอีกกอง ข้างๆ มีปลาย่างเหลือไว้ครึ่งตัว เจ้าของรอยเท้านี้คงเพิ่งไปไม่นาน', 'ในร้านชา พรานเก่าลดเสียงลงแล้วเล่าถึงหมีดำแผลเป็นที่ไม่เคยคำรามเลย เขาชี้ไปทางเนินข้างหน้า'],
  13: ['ลูกธนูปักกลางเสาธงหน้าหมู่บ้าน ไม่มีใครเห็นคนยิงเลย ปลายลูกธนูมีขนสีทองติดอยู่ ลองตามทิศมันไปดูไหม', 'บนทางเดินมีรอยกีบเท้าเล็กๆ กับลูกธนูอีกดอกปักบนต้นไม้ ใครสักคนยิงแม่นจนน่ากลัว', 'เด็กในร้านชาบอกว่าเห็นกวางยืนสองขาถือคันธนูจริงๆ ผู้ใหญ่ไม่มีใครเชื่อ แต่เราเชื่อแล้วล่ะ'],
  3: ['ชาวนาวิ่งมาบอกว่าต้นไม้ท้ายหมู่บ้านถูกถอนทั้งราก รังผึ้งหายไปทั้งรัง เหลือแต่รอยอุ้งเท้าเปื้อนน้ำผึ้ง ลองตามไปดูไหม', 'รอยน้ำผึ้งเหนียวๆ พาเราเข้าป่าลึกไปเรื่อยๆ ต้นไม้สองข้างทางมีรอยกระบองหนามฟาดไว้เป็นระยะ', 'ที่ร้านชา ผึ้งฝูงหนึ่งบินผ่านไปอย่างโมโห เจ้าของร้านชี้ตามไปแล้วบอกว่า มันไปทางเนินโน่น ระวังตัวด้วยนะ'],
};
const GEN_CLUE = ['ชาวบ้านมาเล่าว่าเจอร่องรอยแปลกๆ ของ {boss} ใกล้หมู่บ้าน ทุกคนไม่กล้าออกจากบ้านกันแล้ว ลองตามไปสืบดูไหม', 'เราตามร่องรอยมาตามทาง ดูเหมือน {boss} จะเพิ่งผ่านไปไม่นาน แต่ทางข้างหน้ายังต้องการคนนำทาง', 'คนในร้านชาเล่าเรื่อง {boss} กันให้แซ่ด ทุกคนเห็นตรงกันว่ามันอยู่แถวเนินข้างหน้า'];
const ROADS = ['ทางลำธาร', 'ทางหน้าผา', 'ทางป่าลึก'];
const SIGN = { 'ทางลำธาร': 'รอยเท้าเปียกชื้นมีหยดน้ำเกาะอยู่', 'ทางหน้าผา': 'มีเศษหินร่วงลงมาใหม่ๆ ทุกก้าว', 'ทางป่าลึก': 'กิ่งไม้หักเป็นแนวลึกเข้าไปใต้ร่มเงา' };
const CHOICE_LATER = { id: 'later', label: 'ไว้ก่อน', hint: 'กลับค่าย กลับมาทำได้ก่อนหมดเวลา' }, CHOICE_LEAVE = { id: 'leave', label: 'ไม่สนใจ', hint: 'เรื่องนี้จบไปก่อน อาจมีคนมาบอกอีก' };

/** The popup row of quest step q = {boss: 'nb_n', step, plan, road}. gold, silver = what the player has. ('item' = a step from a save made before 2026-11-08: it is a 'fee' now.) */
export function questRow(q, bossName, gold, silver = 0) {
  const n = +q.boss.slice(3), kind = q.plan[q.step], tier = MINI_TIERS[MINI_TIER_OF[q.boss]], base = { icon: 'icons/hub/sevent_clue', name: 'ชาวบ้านมาแจ้งข่าว', quest: true }, last = q.step === q.plan.length - 1, s = (x) => x.replaceAll('{boss}', bossName);
  if (kind === 'clue') {
    const lines = T1[n] || GEN_CLUE, line = q.step === 0 ? lines[0] : last ? lines[2] : lines[1];
    return { ...base, art: q.step === 0 ? (T1_ART[n] || CLUE_ART[0]) : CLUE_ART[last ? 2 : 1], title: 'ตามเบาะแส', text: s(line), choices: [{ id: 'follow', label: last ? 'ตามไปให้ถึงตัวมัน!' : 'ตามเบาะแสไป', hint: 'ไม่ใช้ Stamina' }, CHOICE_LATER, CHOICE_LEAVE] };
  }
  if (kind === 'item' || kind === 'fee') {
    const F = tier.fee;
    return { ...base, art: ART('chief'), title: 'ชาวบ้านขอความช่วยเหลือ', text: s('ผู้ใหญ่บ้านรู้ที่ซ่อนของ {boss} แต่ชาวบ้านกำลังเดือดร้อน ถ้าเราช่วยออกค่าข้าวค่ายาให้ เขาจะพาไปถึงที่'), choices: [{ id: 'pay_gold', label: `จ่าย ${F.gold} Gold Token`, hint: `มีอยู่ ${gold}`, cannot: gold < F.gold ? `Gold Token ไม่พอ มีอยู่ ${gold}` : '' }, { id: 'pay_silver', label: `จ่าย ${F.silver} Silver Token`, hint: `มีอยู่ ${silver}`, cannot: silver < F.silver ? `Silver Token ไม่พอ มีอยู่ ${silver}` : '' }, CHOICE_LATER, CHOICE_LEAVE] };
  }
  if (kind === 'gold') {
    return { ...base, art: ART('guide'), title: 'จ้างคนนำทาง', text: s(`พรานเฒ่าในร้านชาเคยเห็น {boss} กับตา เขาจะนำทางให้ แต่ไม่ทำฟรีแน่ ขอค่าจ้าง ${tier.gold} Gold Token`), choices: [{ id: 'pay', label: `จ่าย ${tier.gold} Gold Token`, hint: `มีอยู่ ${gold}`, cannot: gold < tier.gold ? `Gold Token ไม่พอ มีอยู่ ${gold}` : '' }, CHOICE_LATER, CHOICE_LEAVE] };
  }
  const right = ROADS[q.road || 0];
  return { ...base, art: ART('fork'), title: 'ทางแยกสามทาง', text: s(`เราตามรอย {boss} มาถึงทางแยก พรานบอกว่ามันชอบไปทางที่${SIGN[right]} ลองดูให้ดีแล้วเลือกทาง ถ้าผิดต้องกลับมาตั้งต้นที่นี่ใหม่`), choices: ROADS.map((r) => ({ id: r === right ? 'follow' : 'wrong', label: r, hint: SIGN[r] })) };
}
