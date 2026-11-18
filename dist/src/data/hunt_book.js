// HUNT BOOK data (หนังสือล่าอสูร, user 2026-11-01: "ระบบหนังสือล่าอสูร เป็น icon แยก ... บอสแต่ละตัวต้องมีไอเทมพิเศษ ที่ไม่ได้จากการคราฟ และมีชิ้นส่วนบางชิ้น ... ปลดล๊อค และได้ค่าพลังบัฟ", design "แบบ 1 สมุดหนัง").
// One row per boss: tab, where (how the HUNT button gets there), 4 trophy parts + their army-wide buff, the relic (never crafted, boss drop only). Logic game/hunt_book.js, screen scenes/huntbook.js,
// icons assets/img/items/hb/<boss>_0 (relic), _1.._4 (parts), prompts + cutter assets/src/hunt_book/make_hb_items.py (which imports nothing from here: keep the two lists in step).
//   buff stat: hp / atk (ATK + M.ATK) / def (DEF + M.DEF) / crit / aspd; size per part HB_PART_BUFF, set bonus (all 4) HB_SET_BUFF.
// (user 2026-11-01, round 2: "เอาบอสด่านออกให้หมด ซอมบี้ไม่ใช่อสูร เอาออก ... icon ตีนเสือ ให้แสดงข้อมูล ของบอส เสือ แพนด้า ลิง กิเลน มังกร ก่อน") a boss may sit in the leaders tab AND in its family tab.
import { HB_NEW_ROWS } from './hunt_book_new.js';
import { HB_WB_ROWS } from './hunt_book_wb.js';
export const HB_TABS = [
  // (user 2026-11-03: "ในหน้าหนังสืออสูร หน้าแรกคือ อสูรอีเว้นทุกตัว") the first tab = every event boss, 6 to a page (scenes/huntbook.js)
  { id: 'event', th: 'อสูรอีเวนต์', bosses: ['ev_tiger', 'ev_panda', 'ev_koi', 'ev_whale', 'ev_jelly', 'ql_jade', 'ql_gold', 'ql_azure', 'ql_crimson', 'ql_silver', 'ql_star', 'dr_boss', 'dr_boss2', 'dr_boss3', 'dr_boss4', 'dr_boss5'] },
  { id: 'wild', th: 'เสือ แพนด้า ปลา วาฬ แมงกะพรุน', bosses: ['ev_tiger', 'ev_panda', 'ev_koi', 'ev_whale', 'ev_jelly'] },
  { id: 'qilin', th: 'กิเลน', bosses: ['ql_jade', 'ql_gold', 'ql_azure', 'ql_crimson', 'ql_silver', 'ql_star'] },
  { id: 'dragon', art: 4, th: 'มังกร', bosses: ['dr_boss', 'dr_boss2', 'dr_boss3', 'dr_boss4', 'dr_boss5'] },
  { id: 'new', art: 5, th: 'อสูรพเนจร 24 ตัว ล่าได้ทุกเมื่อ', bosses: HB_NEW_ROWS.map((r) => r.boss) },
];
export const HB_PART_BUFF = { hp: 0.5, atk: 0.5, def: 0.5, crit: 0.2, aspd: 0.2 };   // % per part
export const HB_SET_BUFF = 1;   // % of the row's set stat when all 4 parts are in
export const HB_STAT_TH = { hp: 'HP', atk: 'ATK / M.ATK', def: 'DEF / M.DEF', crit: 'Crit', aspd: 'ความเร็วโจมตี' };
// HUNTER RANKS (user 2026-11-01: "ออกแบบ ยศนักล่าให้หน่อยสัก 10 ระดับ", "ชื่อเปลี่ยนสีได้ ... เริ่มมาอาจจะ เขียว ฟ้า"): rank by points (bounties + 20 for each boss's first kill), the buffs add up, each rank colours the player's name
export const HB_RANKS = [
  { at: 0, th: 'นักล่าฝึกหัด', color: '#6fd85a', buffs: [] },
  { at: 100, th: 'นักล่าพเนจร', color: '#3fd8a8', buffs: [{ stat: 'hp', v: 1 }] },
  { at: 300, th: 'นักล่าป่าลึก', color: '#5ac0ff', buffs: [{ stat: 'atk', v: 1 }] },
  { at: 600, th: 'นักล่าผู้ชำนาญ', color: '#4a8aff', buffs: [{ stat: 'def', v: 1 }] },
  { at: 1000, th: 'หัวหน้าพราน', color: '#a97aff', buffs: [{ stat: 'crit', v: 1 }], perk: 'ใบประกาศใบที่ 4' },
  { at: 1600, th: 'ผู้พิชิตอสูร', color: '#f06ac8', buffs: [{ stat: 'hp', v: 1 }] },
  { at: 2400, th: 'ขุนพลล่าอสูร', color: '#ff9a3a', buffs: [{ stat: 'atk', v: 1 }], perk: 'เปลี่ยนใบประกาศฟรีวันละ 1 ครั้ง' },
  { at: 3400, th: 'แม่ทัพล่าอสูร', color: '#ff5040', buffs: [{ stat: 'def', v: 1 }] },
  { at: 4800, th: 'ปรมาจารย์ล่าอสูร', color: '#ffd23f', buffs: [{ stat: 'aspd', v: 1 }] },
  { at: 6500, th: 'จ้าวนักล่า', color: '#fff0a0', shimmer: true, buffs: [{ stat: 'hp', v: 2 }, { stat: 'atk', v: 2 }], perk: 'ชื่อสีรุ้งทอง' },
];
export const hbRankIdx = (pts) => { let i = 0; HB_RANKS.forEach((r, k) => { if ((pts || 0) >= r.at) i = k; }); return i; };
/** The name colour of a player with these points; t = seconds (rank 10 shimmers). */
export function hbRankColor(pts, t = 0) { const r = HB_RANKS[hbRankIdx(pts)]; return r.shimmer ? `hsl(${Math.round(t * 70) % 360},95%,68%)` : r.color; }
// Daily bounties: one of each tier (a 4th from 'mid' at rank 5). goal counts the event `kind`; secs / nofall = the boss kill must also meet that.
export const HB_BOUNTIES = [
  { id: 'm15', tier: 'easy', pts: 10, kind: 'minion', goal: 15, th: 'กำจัดบริวาร 15 ตัว' },
  { id: 'm25', tier: 'easy', pts: 10, kind: 'minion', goal: 25, th: 'กำจัดบริวาร 25 ตัว' },
  { id: 'b1', tier: 'easy', pts: 10, kind: 'boss', goal: 1, th: 'ล่าบอส 1 ตัว' },
  { id: 'b2', tier: 'mid', pts: 15, kind: 'boss', goal: 2, th: 'ล่าบอส 2 ตัว' },
  { id: 'm40', tier: 'mid', pts: 15, kind: 'minion', goal: 40, th: 'กำจัดบริวาร 40 ตัว' },
  { id: 'f5', tier: 'mid', pts: 15, kind: 'boss', goal: 1, secs: 300, th: 'ล่าบอสให้จบภายใน 5 นาที' },
  { id: 'b3', tier: 'hard', pts: 25, kind: 'boss', goal: 3, th: 'ล่าบอส 3 ตัว' },
  { id: 'f3', tier: 'hard', pts: 25, kind: 'boss', goal: 1, secs: 180, th: 'ล่าบอสให้จบภายใน 3 นาที' },
  { id: 'nf', tier: 'hard', pts: 25, kind: 'boss', goal: 1, nofall: true, th: 'ล่าบอสโดยไม่มีแม่ทัพล้ม' },
];
const R = (boss, tab, where, hint, set, relic, parts) => ({ boss, tab, where, hint, set, relic, parts: parts.map(([th, stat]) => ({ th, stat })) });
const FULL = (h) => ['hp', 'atk', 'def', h];
const P = (a, b, c, d, last = 'crit') => { const s = FULL(last); return [[a, s[0]], [b, s[1]], [c, s[2]], [d, s[3]]]; };
const REL = (th, slot, stats) => ({ th, slot, stats });
const DRG = (boss) => ({ kind: 'hunt', level: 'dh_' + boss }), EV = (id) => ({ kind: 'event', id });
export const HB_ROWS = [



  R('ql_jade', 'qilin', EV('qilin'), 'เจอได้ในอีเว้นกองทัพกิเลน', 'hp', REL('ไข่มุกหยกกิเลน', 'gem', { hp: 50, mdef: 5 }), P('ขนเมฆหยก', 'เขาหยก', 'เกล็ดเขียว', 'กีบหยก')),
  R('ql_gold', 'qilin', EV('qilin'), 'เจอได้ในอีเว้นกองทัพกิเลน', 'atk', REL('ไข่มุกเพลิงทอง', 'gem', { atk: 6, matk: 6 }), P('ขนเพลิงทอง', 'เขาทอง', 'เกล็ดทอง', 'กีบทอง')),
  R('ql_azure', 'qilin', EV('qilin'), 'เจอได้ในอีเว้นกองทัพกิเลน', 'aspd', REL('ไข่มุกอัสนี', 'gem', { matk: 7, crit: 0.02 }), P('ขนอัสนี', 'เขาคราม', 'เกล็ดฟ้า', 'กีบสายฟ้า', 'aspd')),
  R('ql_crimson', 'qilin', EV('qilin'), 'เจอได้ในอีเว้นกองทัพกิเลน', 'atk', REL('ไข่มุกเลือดชาด', 'gem', { atk: 8, crit: 0.02 }), P('ขนชาด', 'เขาแดง', 'เกล็ดแดง', 'กีบเพลิง')),
  R('ql_silver', 'qilin', EV('qilin'), 'เจอได้ในอีเว้นกองทัพกิเลน', 'def', REL('ไข่มุกจันทร์', 'gem', { def: 6, mdef: 6 }), P('ขนจันทร์', 'เขาเงิน', 'เกล็ดเงิน', 'กีบเงิน')),
  R('ql_star', 'qilin', EV('qilin'), 'เจอได้ในอีเว้นกองทัพกิเลน', 'hp', REL('ไข่มุกดารา', 'gem', { hp: 40, matk: 5, crit: 0.02 }), P('ขนดารา', 'เขาม่วง', 'เกล็ดม่วง', 'กีบดารา', 'aspd')),

  R('ev_panda', 'event', EV('panda'), 'เจอได้ในอีเว้นกองทัพแพนด้า', 'hp', REL('หมวกฟางปรมาจารย์', 'accessory', { hp: 35, atk: 3, matk: 3 }), P('ขนแพนด้าขาวดำ', 'ไม้ไผ่ศักดิ์สิทธิ์', 'ลูกประคำไม้', 'กาน้ำชาเก่า', 'aspd')),
  R('ev_tiger', 'event', EV('tiger'), 'เจอได้ในอีเว้นกองทัพเสือ', 'atk', REL('ตราเสือขาวไป๋หู่', 'accessory', { atk: 5, matk: 5, crit: 0.01 }), P('หนังเสือขาว', 'เขี้ยวไป๋หู่', 'เกราะอกไป๋หู่', 'กรงเล็บไป๋หู่')),

  R('ev_koi', 'event', EV('fish'), 'เจอได้ในอีเว้นกองทัพปลา', 'def', REL('ไข่มุกบัวจักรพรรดินี', 'gem', { mdef: 6, hp: 35 }), P('เกล็ดคาร์ปบัว', 'ครีบหางบัว', 'กลีบบัวทองคำ', 'หนวดคาร์ปทอง', 'aspd')),
  R('ev_whale', 'event', EV('whale'), 'เจอได้ในอีเว้นกองทัพวาฬเมฆ', 'hp', REL('เมฆนิรันดร์', 'cloak', { hp: 40, mdef: 4 }), P('หนังวาฬฟ้า', 'ครีบเมฆ', 'หยดน้ำสายฟ้า', 'เมฆสายฟ้า')),
  R('ev_jelly', 'event', EV('jelly'), 'เจอได้ในอีเว้นกองทัพทะเลดาว', 'atk', REL('มงกุฎดาวลูเมดูซ่า', 'accessory', { matk: 8, crit: 0.02 }), P('แก้วโดมดารา', 'หนวดเรืองแสง', 'ผลึกดาวตก', 'มุกทะเลดาว', 'aspd')),

  R('dr_boss', 'dragon', DRG('dr_boss'), 'กดออกล่าจากหนังสือนี้ได้เลย ใช้ Stamina 1', 'hp', REL('ไข่มุกเมฆาหยก', 'gem', { hp: 55, matk: 6 }), P('เกล็ดหยก', 'เขี้ยวมังกรหยก', 'หนวดเมฆา', 'กรงเล็บหยก')),
  R('dr_boss2', 'dragon', DRG('dr_boss2'), 'กดออกล่าจากหนังสือนี้ได้เลย ใช้ Stamina 1', 'atk', REL('ไข่มุกเพลิงชาด', 'gem', { atk: 9, matk: 5 }), P('เกล็ดชาด', 'เขี้ยวเพลิง', 'หนวดเปลวไฟ', 'กรงเล็บเพลิง')),
  R('dr_boss3', 'dragon', DRG('dr_boss3'), 'กดออกล่าจากหนังสือนี้ได้เลย ใช้ Stamina 1', 'def', REL('ไข่มุกวารี', 'gem', { mdef: 7, hp: 40 }), P('เกล็ดคราม', 'เขี้ยววารี', 'หนวดกระแสน้ำ', 'กรงเล็บคลื่น', 'aspd')),
  R('dr_boss4', 'dragon', DRG('dr_boss4'), 'กดออกล่าจากหนังสือนี้ได้เลย ใช้ Stamina 1', 'atk', REL('ไข่มุกศึกทมิฬ', 'gem', { atk: 10, crit: 0.02 }), P('เกล็ดทมิฬ', 'เขี้ยวศึก', 'เขาดำ', 'กรงเล็บทมิฬ')),
  R('dr_boss5', 'dragon', DRG('dr_boss5'), 'กดออกล่าจากหนังสือนี้ได้เลย ใช้ Stamina 1', 'def', REL('ไข่มุกน้ำแข็ง', 'gem', { def: 7, mdef: 5, crit: 0.01 }), P('เกล็ดเงิน', 'เขี้ยวน้ำแข็ง', 'หนวดหิมะ', 'กรงเล็บน้ำแข็ง', 'aspd')),
].concat(HB_NEW_ROWS, HB_WB_ROWS);
// their pets, same rule as the 24 (user 2026-11-04: "ทำสัตว์เลี้ยงบอสด้วย รวมถึงบอสเสือกับบอสแพนด้า"): boss drop only, data/pets.js WB_PET_LIST
for (const r of HB_ROWS) if (r.boss === 'ev_tiger') r.pet = 'wbp_white_tiger'; else if (r.boss === 'ev_panda') r.pet = 'wbp_panda_sage';
// the monkey bosses left the book like the zombie ones (user 2026-11-04): no more drops, but a relic already owned stays wearable (data/exp_items.js)
export const HB_RETIRED_RELICS = [
  { boss: 'exm_b1', relic: REL('มงกุฎวานรทอง', 'accessory', { atk: 6, matk: 3, crit: 0.02 }) },
  { boss: 'exm_b2', relic: REL('เขี้ยวจ่าฝูง', 'ring', { hp: 40, atk: 4 }) },
  { boss: 'exm_b3', relic: REL('คู่ดาบวายุแดง', 'gem', { atk: 5, crit: 0.03 }) },
  { boss: 'exm_b4', relic: REL('หินยักษ์ผาสูง', 'accessory', { hp: 45, def: 6 }) },
  { boss: 'exm_b5', relic: REL('พัดลมเฒ่า', 'cloak', { matk: 7, mdef: 4 }) },
];
export const HB_BY_BOSS = Object.fromEntries(HB_ROWS.map((r) => [r.boss, r]));
export const hbRowsOf = (i) => HB_TABS[i].bosses.map((b) => HB_BY_BOSS[b]);
export const hbIcon = (boss, i) => `items/hb/${boss}_${i}`;   // i = 0 the relic, 1..4 the parts
export const hbRelicId = (boss) => 'rl_' + boss;
