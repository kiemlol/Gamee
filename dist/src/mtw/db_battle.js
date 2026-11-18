// MyTeam Warlords: heroes that fight with their database stats (user 2026-10-23: "ให้ค่าพลังหลักและรองจาก C001-C008
// ใช้ตอนต่อสู้จริงด้วย (HP ดาเมจ เกราะ ความเร็ว)"). Skills / ults / traits stay the old in-game kit.
//   DB_ROW            heroId -> HeroID.xlsx No
//   dbBattle(heroId)  {hp, atk, matk, def, mdef, spd, aspdMul} on the game's battle scale (game/stats.js computeStats),
//                     from the row's main + secondary stats (src/mtw/stats.js, no DB skills), or null
// The sheet numbers are ~15x the old battle numbers (MaxHP 2280 vs hp 140), so each one is divided by a fixed K below
// (K picked so the Shu heroes land near their old level-1 values); Speed / ASPD use src/mtw/stats.js battleNumbers.
import { HEROES as DB } from '../data/heroes_db.js';
import { computeStats, battleNumbers } from './stats.js';
import { JOB_CODE } from './jobs.js';
import { isJobHero } from '../data/jobs.js';
import { HEROES } from '../data/heroes.js';

export const DB_ROW = { liubei: 'C001', guanyu: 'C002', zhangfei: 'C003', zhaoyun: 'C004', machao: 'C005', huangzhong: 'C006', zhugeliang: 'C007', pangtong: 'C008', jiangwei: 'C009', weiyan: 'C010', caocao: 'C011', dianwei: 'C013', xuzhu: 'C012', xiahouyuan: 'C014', hansui: 'C113', yuantan: 'C115', huojun: 'C150', xuhuang: 'C015', zhangliao: 'C016', jiling: 'C109', guojia: 'C019', xiahoudun: 'C018', gongsungong: 'C122', chendeng: 'C138', simayi: 'C020', zhugejin: 'C072', sunquan: 'C021', zhoutai: 'C023', ganning: 'C022', taishici: 'C024', sunce: 'C025', caohong: 'C065', lumeng: 'C026', caimao: 'C120', gongsunxi: 'C126', sunjian: 'C027', luxun: 'C030', lingtong: 'C028', zhouyu: 'C029', zhujun: 'C082', dingyuan: 'C111', lubu2: 'C031', yuanshu: 'C032', yuanshao: 'C033', yuejin: 'C067', zhugeke: 'C141', dongzhuo: 'C061', zhanghe: 'C034', yangang: 'C133', gongsundu: 'C124', gongsunzan: 'C035', yanliang: 'C036', gongsunfan: 'C125', zhangbao2: 'C059', guanxing: 'C058', wenchou: 'C037', handang: 'C075', menghuo: 'C038', chengong: 'C039', xushu: 'C051', masu: 'C052', maliang: 'C053', zhoucang: 'C054', guanping: 'C055', guanyinping: 'C041', zhurong: 'C043', zhenji: 'C044', huangyueying: 'C042', caiwenji: 'C045', daqiao: 'C046', lulingqi: 'C049', xiaoqiao: 'C047', diaochan: 'C050', ladymi: 'C091', wuguotai: 'C092', dufuren: 'C093', bianshi: 'C094', caifuren: 'C095', xingcai: 'C096', zhangshiping: 'C097', simahui: 'C098', huatuo: 'C099', cuizhouping: 'C100', sunshangxiang: 'C048', shamoke: 'C056', madai: 'C057', yanyan: 'C060', caopi: 'C062', caozhi: 'C063', jiaxu: 'C064', pangde: 'C066', zumao: 'C074', xusheng: 'C078', chengpu: 'C076', huanggai: 'C077', chenwu: 'C080', wangkuang: 'C105', luzhi: 'C081', yushe: 'C110', yuanshang: 'C117', yushe2: 'C146', dingfeng: 'C079', mawan: 'C131', dengai: 'C069', huaxiong: 'C084', zangba: 'C118', lidian: 'C144', xiahouba: 'C148', liupi: 'C147', peiyuanshao: 'C130', mateng: 'C085', gaoshun: 'C112', zhangji: 'C145', xunyu: 'C068', fazheng: 'C103', lusu: 'C071', chengyu: 'C104', maxiu: 'C132', huangfusong: 'C083', lijue: 'C086', guosi: 'C087', liru: 'C088', zoujing: 'C129', taoqian: 'C119', dongtuna: 'C106', mulu: 'C102', mengjie: 'C137', liubiao: 'C107', wangyun: 'C128', shenpei: 'C134', sunqian: 'C136', zhonghui: 'C121', hejin: 'C135', zhangmiao: 'C142', kongrong: 'C149', gongsunkang: 'C114', cap_xuzhu6: 'C012', guanhai: 'C139', dengmao: 'C143', zhangjiao: 'C040', zhangbao: 'C090', zhangliang: 'C089', liaohua: 'C101', yujin: 'C070', jiangqin: 'C073', dongmin: 'C108', caoren: 'C017', heyi: 'C140', gongsunyuan: 'C123', mengyou: 'C127', yuanxi: 'C116' };   // cap_*: captive generals (data/heroes.js CAPTIVE_HEROES)
export const K = { hp: 1, atk: 1, matk: 1, def: 1, mdef: 1 };   // 2026-10-25: the database is battle-size now (tools/rescale_db.py) - was 15 / 13 / 9 / 20 / 8

// main job heroes (data/jobs.js): their class "User" row (C151..), so the hero page = the battle for them too (2026-10-25)
const USER_ROW = {};
for (const r of Object.values(DB)) if (r.Class === 'User' && r.Job && !USER_ROW[r.Job]) USER_ROW[r.Job] = r.No;
export function rowOfHero(heroId) {
  if (DB_ROW[heroId]) return DB_ROW[heroId];
  // main job heroes AND every other hero without its own row (older heroes): the User row of its class, so every hero fights
  // with the one formula (user 2026-10-25: "เกมมันต้องมีสูตรเดียว")
  const h = HEROES[heroId], code = h && JOB_CODE[h.class];
  return (code && USER_ROW[code]) || USER_ROW.SW || null;
}
export function dbBattle(heroId) {
  const no = rowOfHero(heroId), row = no && DB[no];
  if (!row) return null;
  const s = computeStats({ no, background: null, personality: [], noSkills: !!DB_ROW[heroId] });
  const b = battleNumbers(s, row.Job);
  return {
    no, hp: s.MaxHP / K.hp, atk: s.Damage / K.atk, matk: s['M.Dmg'] / K.matk, def: s.Armor / K.def, mdef: s['M.Def'] / K.mdef,
    spd: b.walk, aspdMul: 1 / Math.max(0.1, s.ASPD),
    critical: s.Critical || 0, lucky: s.Lucky || 0, sheet: s,   // sheet Critical / Lucky (user 2026-10-25: crit chance = Critical - target Lucky)
  };
}
