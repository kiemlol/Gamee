// MyTeam Warlords jobs (user 2026-10-23): game class id <-> Job code of data/source/HeroID.xlsx / ItemWebID.xlsx.
// The job pick list itself is game/tutorial.js JOBS (same order). The old Acolyte job is replaced by the Bomber (BM).
export const JOB_CODE = {
  swordman: 'SW',   // นักดาบ
  spearman: 'SP',   // ทวน
  archer: 'AC',     // นักธนู
  thief: 'AS',      // โจร
  mage: 'AD',       // นักเวท
  shieldman: 'SH',  // ดาบโล่ (new job 2026-10-23; the xlsx 'User' SH row is the shield row)
  merchant: 'MC',   // พ่อค้า (was SH until 2026-10-23)
  bomber: 'BM',     // ระเบิด (replaces นักบวช; mid-range bomb thrower)
  gunner: 'GU',     // ปืน (new)
};
export const CLASS_OF_CODE = Object.fromEntries(Object.entries(JOB_CODE).map(([cls, code]) => [code, cls]));
