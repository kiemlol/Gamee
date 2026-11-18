// Thai for the WORLD BOSS (user 2026-10-21; docs/design/world_boss.md §7): arena names, boss barks, results lines, the
// server's World Boss / Board Rewards letters (server/world_boss.mjs, server/board_payouts.mjs - scenes/mailbox.js
// translates titles + bodies line by line through these rules), hints. UI labels stay English (WORLD BOSS, SERVER HP,
// HUNT!, YOUR DAMAGE, ENRAGED, FRENZY, Grade); sentences in the screens use L(en, th) inline.
// The marquee texts (game/announce.js) come from the server config already in both languages.
const GR = { B: 'B', A: 'A', S: 'S', SS: 'SS', C: 'C' };
export default {
  // arenas of the beasts (data/world_boss.js WB_PLACE)
  'Bamboo Grove': 'ป่าไผ่สงบ',
  'Thunder Peaks': 'ยอดเขาอัสนี',
  'Jade Cloud Temple': 'วิหารเมฆหยก',
  'Iron Claw Fort': 'ป้อมเหล็กกรงเล็บ',
  'Crystal Shoals': 'หาดคริสตัล',
  'Ember Crater': 'ปล่องภูเขาไฟอัคคี',
  'Lotus Mire': 'บึงบัว',
  'Dream Hollow': 'หุบเขาแห่งฝัน',
  'Guardian Gate': 'ประตูผู้พิทักษ์',
  'Sun Tomb': 'สุสานสุริยา',
  'Sky Harbor': 'ท่าเรือนภา',
  'Star Reef': 'แนวปะการังดวงดาว',
  // boss barks after a hunt (results screen; keys -> Thai)
  wb_bark_result_panda_sage: 'ความสงบของข้า...ยังไม่แตกสลายง่าย ๆ หรอก!',
  wb_bark_result_thunder_qilin: 'สายฟ้ายังไม่สิ้น... กลับมาอีกสิ!',
  wb_bark_result_jade_dragon: 'เจ้าพวกมนุษย์ตัวจิ๋ว... ข้ายังไม่ล้มหรอก!',
  wb_bark_result_white_tiger: 'กรงเล็บเหล็กไม่เคยถอย!',
  wb_bark_result_black_tortoise: 'กระดองข้าทนมาพันปี... อีกนิดหน่อยไม่สะเทือน',
  wb_bark_result_vermilion_phoenix: 'ข้าจะลุกขึ้นจากเถ้าถ่านอีกครั้ง!',
  wb_bark_result_lotus_koi: 'สายน้ำยังไหล... บัวยังบาน',
  wb_bark_result_dream_baku: 'ฝันดีนะ... ตลอดไปเลย~',
  wb_bark_result_lion_dog: 'ศาลนี้ยังมีผู้เฝ้าอยู่!',
  wb_bark_result_scarab_pharaoh: 'ดวงอาทิตย์ยังไม่ลับขอบฟ้า!',
  wb_bark_result_cloud_whale: 'บูมมม... พายุยังไม่จบ',
  wb_bark_result_star_jelly: 'ดวงดาวแตกได้... แต่รวมใหม่ได้เสมอ~',
  // objective / letters
  'Hunt the World Boss': 'ล่าบอสโลก',
  'Hunt not verified': 'ผลการล่าตรวจสอบไม่ผ่าน',
  'Hunt reward included.': 'รวมรางวัลการล่าแล้ว',
  'You have not seen the last of me!': 'เจ้ายังไม่ได้เห็นข้าเป็นครั้งสุดท้ายหรอก!',
  'The World Boss is resting this week': 'บอสโลกพักผ่อนในสัปดาห์นี้',
  'Finish your current hunt first': 'จบการล่าที่ค้างอยู่ก่อน',
  'Clear Chapter 1 stage 8 to unlock the World Boss': 'ผ่านบทที่ 1 ด่าน 8 เพื่อปลดล็อกบอสโลก',
};
export const rules = [
  [/^World Boss hunt: (.+) - grade (C|B|A|S|SS)$/, (m, tr) => `ล่าบอสโลก: ${tr(m[1])} - เกรด ${GR[m[2]]}`],
  [/^Damage (\d+)( \(capped\))? · grade (C|B|A|S|SS)\.$/, (m) => `ดาเมจ ${m[1]}${m[2] ? ' (ถูกจำกัด)' : ''} · เกรด ${m[3]}`],
  [/^Daily grade bonus (B|A|S|SS)\.$/, 'โบนัสเกรดประจำวัน $1'],
  [/^Weekly milestone (\d+) reached!$/, 'ถึงหลักไมล์ประจำสัปดาห์ $1 แล้ว!'],
  [/^(.+) Lv (\d+) slain!$/, (m, tr) => `${tr(m[1])} Lv ${m[2]} ถูกปราบแล้ว!`],
  [/^The server brought down (.+) Lv (\d+)\. Thank you for joining the hunt!$/, (m, tr) => `นักล่าทั้งเซิร์ฟเวอร์ล้ม ${tr(m[1])} Lv ${m[2]} ได้แล้ว ขอบคุณที่ร่วมล่า!`],
  [/^Beastbane: last hit on (.+) Lv (\d+)$/, (m, tr) => `ผู้ปิดฉาก: ตีปิดท้าย ${tr(m[1])} Lv ${m[2]}`],
  [/^Your hunt landed the final blow on (.+) Lv (\d+)\. The Beastbane mark shines next to your name on the board\.$/, (m, tr) => `การล่าของคุณปิดฉาก ${tr(m[1])} Lv ${m[2]} ตราผู้ปิดฉากจะส่องประกายข้างชื่อคุณบนกระดานอันดับ`],
  [/^This hunt could not be verified \(reported (\d+), re-simulated (\d+)\), so it does not count for the ranks\.$/, 'ผลการล่าครั้งนี้ตรวจสอบไม่ผ่าน (รายงาน $1 จำลองซ้ำได้ $2) จึงไม่นับเข้าอันดับ'],
  [/^World Boss weekly rank (\d+) - (.+)$/, (m, tr) => `อันดับบอสโลกประจำสัปดาห์ ${m[1]} - ${tr(m[2])}`],
  [/^You finished the World Boss week at Rank (\d+) with (\d+) damage\. Well hunted!$/, 'คุณจบสัปดาห์บอสโลกที่อันดับ $1 ด้วยดาเมจ $2 ล่าได้ยอดเยี่ยม!'],
  [/^World Boss rank (\d+) reward$/, 'รางวัลอันดับบอสโลก $1'],
  [/^World Boss damage this week: (\d+) \(Rank (\d+)\)\.$/, 'ดาเมจบอสโลกสัปดาห์นี้: $1 (อันดับ $2)'],
  [/^(.+) reward - Rank (\d+)$/, (m, tr) => `รางวัล ${tr(m[1])} - อันดับ ${m[2]}`],
  [/^You finished Rank (\d+) on the (.+) board \((.+) (\d+)\)\. Well done!$/, (m, tr) => `คุณจบอันดับ ${m[1]} บนกระดาน ${tr(m[2])} (${tr(m[3])} ${m[4]}) ยอดเยี่ยม!`],
  [/^No Hunt Tickets left - new ones every day at (\d\d:\d\d)$/, 'ตั๋วล่าหมดแล้ว - ได้ใหม่ทุกวันเวลา $1'],
  [/^Hunt rejected: (.+)$/, 'การล่าถูกปฏิเสธ: $1'],
];
