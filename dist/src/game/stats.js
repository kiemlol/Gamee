// V3 hero stats (GDD_V3 §1–§3, contract §9). Pure + Node-safe: only data imports, no scenes / DOM.
//   HERO_BASE[heroId] = {str, agi, int, luk, classHP, classSPD, classASPD, dmgType, ranged}
//   computeStats(heroId, build?) -> {str, agi, int, luk, hp, atk, matk, def, mdef, spd, aspd, lucky, lds, summons, petSummons, crit,
//     level, dmgType, power, power1, powerMul, def1, mdef1, classASPD, aspdMul}
//   build = {level, alloc:{str,agi,int,luk}, items:[{stats:{atk,matk,def,mdef,hp,spd,aspd,lucky,str,agi,int,luk,crit}}],
//            pet: petId|null}  (everything optional — no build = level 1, no gear, no pet)
//   itemStats(item) -> normalized flat stat object of one item instance (missing keys = 0).
// Level-1 no-gear values equal the pre-V3 hero numbers: HP = hero.hp, SPD = hero.speed, ASPD = basic.rate and
// power (ATK for physical, M.ATK for magic heroes) = power1, so every ability's damage x power/power1 = x1.
import { HEROES } from '../data/heroes.js';
import { dbBattle, K, DB_ROW } from '../mtw/db_battle.js';
import { computeStats as mtwSheet, isStatusTrait, STAT_FROM_BASE, BASE as MAIN_STATS } from '../mtw/stats.js';   // build.traits (server-cleaned builds): the Status traits Sk221-270   // MyTeam Warlords: Shu heroes fight with their C001-C008 stats
import { graceValue } from './shrine.js';   // Shrine pages (shrineBonus)
import { PETS, petSheetBonus } from '../data/pets.js';   // pet -> hero page stats (fix 2026-11-01)
import { forgedStats, optionBonus, classKit, STARTER_WEAPON, EQUIPMENT } from '../data/items.js';   // EQUIPMENT: Items tab passive effects   // Blacksmith: +N upgrades + random options

// class primaries (§1) + damage type; classHP / classSPD / classASPD are derived below from today's hero numbers
const PRIMARY = {
  bram:    { str: 8,  agi: 4, int: 2,  luk: 3, dmgType: 'physical', ranged: false },
  brakka:  { str: 10, agi: 3, int: 1,  luk: 3, dmgType: 'physical', ranged: false },
  fen:     { str: 5,  agi: 9, int: 2,  luk: 4, dmgType: 'physical', ranged: true },
  garrick: { str: 7,  agi: 6, int: 2,  luk: 4, dmgType: 'physical', ranged: true },
  gus:     { str: 4,  agi: 5, int: 6,  luk: 6, dmgType: 'magic', ranged: false },
  mira:    { str: 2,  agi: 4, int: 9,  luk: 3, dmgType: 'magic', ranged: true },
  rosa:    { str: 3,  agi: 4, int: 8,  luk: 4, dmgType: 'magic', ranged: true },
  yuki:    { str: 2,  agi: 5, int: 9,  luk: 3, dmgType: 'magic', ranged: true },
  sera:    { str: 2,  agi: 4, int: 10, luk: 3, dmgType: 'magic', ranged: true },
  sora:    { str: 2,  agi: 5, int: 9,  luk: 5, dmgType: 'magic', ranged: true },
  // V5 (L1 = hero.hp / hero.speed / basic.rate as always): Thorgar HP 150 SPD 235 0.75 s, Rei HP 115 SPD 285 0.24 s,
  // Milo HP 115 SPD 255 0.4 s
  thorgar: { str: 9,  agi: 4, int: 1,  luk: 4, dmgType: 'physical', ranged: true },
  rei:     { str: 6,  agi: 9, int: 1,  luk: 6, dmgType: 'physical', ranged: false },
  milo:    { str: 5,  agi: 5, int: 3,  luk: 8, dmgType: 'physical', ranged: true },   // V4: L1 = HP 100 / SPD 255 / ASPD 0.42 s
  // V5.1 Liu Bei (Battle Pass): L1 = HP 140 / SPD 260 / 0.3 s, physical melee Swordman
  liubei:  { str: 7,  agi: 7, int: 3,  luk: 5, dmgType: 'physical', ranged: false },
  // V7 Spearmen: Guan Yu L1 = HP 150 / SPD 245 / 0.55 s, Zhang Fei L1 = HP 170 / SPD 240 / 0.55 s (physical melee)
  guanyu:   { str: 8,  agi: 5, int: 3,  luk: 4, dmgType: 'physical', ranged: false },
  zhangfei: { str: 9,  agi: 4, int: 1,  luk: 5, dmgType: 'physical', ranged: false },
  // V10 Zhao Yun: L1 = HP 140 / SPD 262 / 0.46 s (physical melee Spearman, quick diver)
  zhaoyun:  { str: 7,  agi: 7, int: 2,  luk: 5, dmgType: 'physical', ranged: false },
  // V10 Zhuge Liang: L1 = HP 94 / SPD 252 / 0.48 s (fragile magic Mage, the highest INT of the roster: M.ATK 55)
  zhugeliang: { str: 2, agi: 4, int: 11, luk: 4, dmgType: 'magic', ranged: true },
  // V10 Ma Chao: L1 = HP 160 / SPD 248 / 0.5 s (physical melee Spearman: tougher + slower than Zhao Yun, hits hard)
  machao:   { str: 9,  agi: 5, int: 1,  luk: 5, dmgType: 'physical', ranged: false },
  // Lu Bu: L1 = HP 170 / SPD 244 / 0.55 s (physical melee Spearman: the mightiest - strongest STR of the spearmen, slower)
  lubu:     { str: 10, agi: 4, int: 1,  luk: 5, dmgType: 'physical', ranged: false },
  // V10 Pang Tong: L1 = HP 102 / SPD 250 / 0.5 s (magic Mage: a hair less INT than Zhuge Liang, a little sturdier + luckier)
  pangtong: { str: 3, agi: 4, int: 10, luk: 5, dmgType: 'magic', ranged: true },
  // V10 Huang Zhong: L1 = HP 118 / SPD 258 / 0.42 s (physical ranged Archer: veteran - strong + lucky, less agile than Fen)
  huangzhong: { str: 8, agi: 6, int: 2, luk: 7, dmgType: 'physical', ranged: true },
  xiahouyuan: { str: 7, agi: 8, int: 2, luk: 6, dmgType: 'physical', ranged: true },
  hansui: { str: 8, agi: 6, int: 2, luk: 5, dmgType: 'physical', ranged: true },
  yuantan: { str: 7, agi: 7, int: 3, luk: 5, dmgType: 'physical', ranged: true },
  huojun: { str: 6, agi: 8, int: 3, luk: 6, dmgType: 'physical', ranged: true },
  xuhuang: { str: 10, agi: 3, int: 1, luk: 3, dmgType: 'physical', ranged: false },
  zhangliao: { str: 9, agi: 7, int: 1, luk: 3, dmgType: 'physical', ranged: false },
  jiling: { str: 9, agi: 4, int: 1, luk: 3, dmgType: 'physical', ranged: false },
  gongsundu: { str: 7, agi: 9, int: 1, luk: 3, dmgType: 'physical', ranged: false },
  guojia: { str: 1, agi: 4, int: 11, luk: 4, dmgType: 'magic', ranged: true },
  xiahoudun: { str: 10, agi: 4, int: 1, luk: 4, dmgType: 'physical', ranged: false },
  gongsungong: { str: 1, agi: 4, int: 10, luk: 4, dmgType: 'magic', ranged: true },
  chendeng: { str: 1, agi: 5, int: 10, luk: 4, dmgType: 'magic', ranged: true },
  simayi: { str: 1, agi: 4, int: 11, luk: 4, dmgType: 'magic', ranged: true },
  zhugejin: { str: 1, agi: 4, int: 10, luk: 5, dmgType: 'magic', ranged: true },
  sunquan: { str: 9, agi: 5, int: 3, luk: 5, dmgType: 'physical', ranged: false },
  zhoutai: { str: 9, agi: 7, int: 1, luk: 5, dmgType: 'physical', ranged: false },
  ganning: { str: 7, agi: 6, int: 3, luk: 6, dmgType: 'physical', ranged: true },
  taishici: { str: 7, agi: 9, int: 1, luk: 5, dmgType: 'physical', ranged: false },
  sunce: { str: 8, agi: 7, int: 2, luk: 6, dmgType: 'physical', ranged: true },
  caohong: { str: 7, agi: 7, int: 2, luk: 6, dmgType: 'physical', ranged: true },
  lumeng: { str: 6, agi: 6, int: 5, luk: 6, dmgType: 'physical', ranged: true },
  caimao: { str: 6, agi: 6, int: 4, luk: 6, dmgType: 'physical', ranged: true },
  gongsunxi: { str: 6, agi: 7, int: 4, luk: 6, dmgType: 'physical', ranged: true },
  sunjian: { str: 10, agi: 5, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  luxun: { str: 7, agi: 7, int: 4, luk: 6, dmgType: 'physical', ranged: true },
  lingtong: { str: 8, agi: 9, int: 1, luk: 6, dmgType: 'physical', ranged: false },
  zhouyu: { str: 1, agi: 4, int: 11, luk: 5, dmgType: 'magic', ranged: true },
  zhujun: { str: 7, agi: 7, int: 3, luk: 6, dmgType: 'physical', ranged: true },
  dingyuan: { str: 8, agi: 6, int: 3, luk: 5, dmgType: 'physical', ranged: true },
  lubu2: { str: 10, agi: 4, int: 1, luk: 5, dmgType: 'physical', ranged: false },
  yuanshu: { str: 6, agi: 8, int: 3, luk: 6, dmgType: 'physical', ranged: true },
  yuanshao: { str: 6, agi: 6, int: 5, luk: 6, dmgType: 'physical', ranged: true },
  yuejin: { str: 7, agi: 7, int: 3, luk: 6, dmgType: 'physical', ranged: true },
  zhugeke: { str: 5, agi: 6, int: 7, luk: 6, dmgType: 'physical', ranged: true },
  dongzhuo: { str: 11, agi: 3, int: 3, luk: 6, dmgType: 'physical', ranged: false },
  zhanghe: { str: 8, agi: 8, int: 4, luk: 5, dmgType: 'physical', ranged: false },
  yangang: { str: 7, agi: 9, int: 1, luk: 3, dmgType: 'physical', ranged: false },
  gongsunzan: { str: 8, agi: 7, int: 3, luk: 5, dmgType: 'physical', ranged: false },
  yanliang: { str: 8, agi: 9, int: 1, luk: 6, dmgType: 'physical', ranged: false },
  gongsunfan: { str: 7, agi: 10, int: 1, luk: 6, dmgType: 'physical', ranged: false },
  zhangbao2: { str: 9, agi: 7, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  guanxing: { str: 8, agi: 8, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  wenchou: { str: 10, agi: 6, int: 1, luk: 5, dmgType: 'physical', ranged: false },
  handang: { str: 8, agi: 8, int: 2, luk: 6, dmgType: 'physical', ranged: false },
  menghuo: { str: 11, agi: 4, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  chengong: { str: 1, agi: 4, int: 11, luk: 5, dmgType: 'magic', ranged: true },
  zhenji: { str: 1, agi: 4, int: 11, luk: 5, dmgType: 'magic', ranged: true },   // C044 Zhen Ji (abilities_zhenji.js)
  daqiao: { str: 1, agi: 4, int: 11, luk: 5, dmgType: 'magic', ranged: true },   // C046 Da Qiao (abilities_daqiao.js)
  caiwenji: { str: 1, agi: 4, int: 11, luk: 5, dmgType: 'magic', ranged: true },   // C045 Cai Wenji (abilities_caiwenji.js; was the mageice kitId)
  lulingqi: { str: 5, agi: 8, int: 2, luk: 6, dmgType: 'physical', ranged: true },   // C049 Lu Lingqi (abilities_lulingqi.js; was the archer kitId - same primaries)
  ladymi: { str: 1, agi: 4, int: 11, luk: 5, dmgType: 'magic', ranged: true },   // C091 Lady Mi (abilities_ladymi.js; was the mageice kitId - now the AD story-heroine line like Cai Wenji / Da Qiao)
  wuguotai: { str: 5, agi: 8, int: 2, luk: 7, dmgType: 'physical', ranged: true },   // C092 Lady Wu (abilities_wuguotai.js; was the gunner kitId - same primaries)
  xingcai: { str: 1, agi: 4, int: 11, luk: 5, dmgType: 'magic', ranged: true },
  simahui: { str: 2, agi: 5, int: 10, luk: 4, dmgType: 'magic', ranged: true },   // C098 Sima Hui (abilities_simahui.js = Invo's kit; was the mageice kitId - Invo's primaries)
  cuizhouping: { str: 2, agi: 4, int: 10, luk: 5, dmgType: 'magic', ranged: true },   // C100 Cui Zhouping (abilities_cuizhouping.js = Zenvoker's kit; was the mageice kitId - Zenvoker's primaries)
  dufuren: { str: 6, agi: 5, int: 4, luk: 6, dmgType: 'physical', ranged: true },   // C093 Lady Du (abilities_dufuren.js; was the bomber kitId - same primaries)   // C096 Zhang Xingcai (abilities_xingcai.js; was the mageice kitId)
  caifuren: { str: 1, agi: 4, int: 11, luk: 5, dmgType: 'magic', ranged: true },   // C095 Lady Cai (abilities_caifuren.js; was the mageice kitId - AD story-heroine line like Lady Bian)
  bianshi: { str: 1, agi: 4, int: 11, luk: 5, dmgType: 'magic', ranged: true },   // C094 Lady Bian (abilities_bianshi.js; was the mageice kitId - AD story-heroine line like Lady Mi)
  zhangshiping: { str: 8, agi: 5, int: 2, luk: 5, dmgType: 'physical', ranged: false },   // C097 Zhang Shiping (abilities_zhangshiping.js; was the swordman kitId - same SW primaries)
  huatuo: { str: 1, agi: 4, int: 11, luk: 5, dmgType: 'magic', ranged: true },   // C099 Hua Tuo (abilities_huatuo.js; was the mageice kitId - AD healer line like Lady Mi / Lady Bian)
  xushu: { str: 2, agi: 4, int: 11, luk: 5, dmgType: 'magic', ranged: true },
  masu: { str: 2, agi: 5, int: 10, luk: 5, dmgType: 'magic', ranged: true },
  maliang: { str: 1, agi: 4, int: 11, luk: 6, dmgType: 'magic', ranged: true },
  zhoucang: { str: 11, agi: 5, int: 1, luk: 5, dmgType: 'physical', ranged: false },
  guanping: { str: 9, agi: 7, int: 2, luk: 4, dmgType: 'physical', ranged: false },
  shamoke: { str: 8, agi: 7, int: 2, luk: 5, dmgType: 'physical', ranged: true },
  madai: { str: 10, agi: 6, int: 2, luk: 4, dmgType: 'physical', ranged: false },
  yanyan: { str: 8, agi: 8, int: 2, luk: 4, dmgType: 'physical', ranged: true },
  caopi: { str: 9, agi: 7, int: 4, luk: 4, dmgType: 'physical', ranged: false },
  caozhi: { str: 1, agi: 4, int: 12, luk: 5, dmgType: 'magic', ranged: true },
  jiaxu: { str: 1, agi: 5, int: 11, luk: 5, dmgType: 'magic', ranged: true },
  pangde: { str: 9, agi: 8, int: 1, luk: 5, dmgType: 'physical', ranged: false },
  zumao: { str: 10, agi: 5, int: 3, luk: 5, dmgType: 'physical', ranged: false },
  xusheng: { str: 8, agi: 9, int: 1, luk: 5, dmgType: 'physical', ranged: false },
  chengpu: { str: 9, agi: 5, int: 4, luk: 5, dmgType: 'physical', ranged: false },
  huanggai: { str: 10, agi: 3, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  chenwu: { str: 10, agi: 6, int: 1, luk: 5, dmgType: 'physical', ranged: false },
  wangkuang: { str: 9, agi: 6, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  luzhi: { str: 8, agi: 4, int: 6, luk: 5, dmgType: 'physical', ranged: false },
  yushe: { str: 9, agi: 7, int: 1, luk: 5, dmgType: 'physical', ranged: false },
  yuanshang: { str: 9, agi: 7, int: 1, luk: 5, dmgType: 'physical', ranged: false },
  yushe2: { str: 9, agi: 5, int: 4, luk: 5, dmgType: 'physical', ranged: false },
  dingfeng: { str: 8, agi: 9, int: 1, luk: 5, dmgType: 'physical', ranged: false },
  mawan: { str: 8, agi: 9, int: 1, luk: 5, dmgType: 'physical', ranged: false },
  dengai: { str: 9, agi: 5, int: 5, luk: 5, dmgType: 'physical', ranged: false },
  huaxiong: { str: 11, agi: 4, int: 1, luk: 5, dmgType: 'physical', ranged: false },
  zangba: { str: 10, agi: 6, int: 1, luk: 5, dmgType: 'physical', ranged: false },
  lidian: { str: 9, agi: 4, int: 6, luk: 5, dmgType: 'physical', ranged: false },
  xiahouba: { str: 9, agi: 7, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  liupi: { str: 8, agi: 9, int: 1, luk: 5, dmgType: 'physical', ranged: false },
  peiyuanshao: { str: 8, agi: 9, int: 1, luk: 6, dmgType: 'physical', ranged: false },
  mateng: { str: 10, agi: 6, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  gaoshun: { str: 10, agi: 6, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  zhangji: { str: 10, agi: 5, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  xunyu: { str: 1, agi: 5, int: 11, luk: 5, dmgType: 'magic', ranged: true },
  fazheng: { str: 1, agi: 5, int: 11, luk: 5, dmgType: 'magic', ranged: true },
  lusu: { str: 1, agi: 5, int: 11, luk: 5, dmgType: 'magic', ranged: true },
  chengyu: { str: 1, agi: 5, int: 11, luk: 5, dmgType: 'magic', ranged: true },
  maxiu: { str: 1, agi: 5, int: 11, luk: 5, dmgType: 'magic', ranged: true },
  huangfusong: { str: 8, agi: 7, int: 3, luk: 5, dmgType: 'physical', ranged: false },
  lijue: { str: 6, agi: 8, int: 3, luk: 6, dmgType: 'physical', ranged: true },
  guosi: { str: 6, agi: 8, int: 3, luk: 6, dmgType: 'physical', ranged: true },
  liru: { str: 6, agi: 7, int: 4, luk: 6, dmgType: 'physical', ranged: true },
  zoujing: { str: 10, agi: 5, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  taoqian: { str: 6, agi: 7, int: 4, luk: 6, dmgType: 'physical', ranged: true },
  dongtuna: { str: 10, agi: 5, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  mulu: { str: 1, agi: 5, int: 11, luk: 5, dmgType: 'magic', ranged: true },
  mengjie: { str: 1, agi: 5, int: 11, luk: 5, dmgType: 'magic', ranged: true },
  liubiao: { str: 1, agi: 5, int: 11, luk: 5, dmgType: 'magic', ranged: true },
  wangyun: { str: 1, agi: 5, int: 11, luk: 5, dmgType: 'magic', ranged: true },
  shenpei: { str: 1, agi: 5, int: 11, luk: 5, dmgType: 'magic', ranged: true },
  sunqian: { str: 1, agi: 5, int: 11, luk: 5, dmgType: 'magic', ranged: true },
  zhonghui: { str: 6, agi: 8, int: 3, luk: 6, dmgType: 'physical', ranged: true },
  hejin: { str: 6, agi: 8, int: 3, luk: 6, dmgType: 'physical', ranged: true },
  zhangmiao: { str: 6, agi: 8, int: 3, luk: 6, dmgType: 'physical', ranged: true },
  kongrong: { str: 6, agi: 8, int: 3, luk: 6, dmgType: 'physical', ranged: true },
  akrifle: { str: 6, agi: 8, int: 3, luk: 6, dmgType: 'physical', ranged: true },   // AK-47 test heroes (kitId)
  // V10 elf archmages: Sumi L1 = HP 98 / SPD 252 / 0.46 s (magic Mage, burst writer), Solenne L1 = HP 112 / SPD 255 / 0.48 s
  // (magic Acolyte healer, Rosa-like with a touch more INT)
  sumi:     { str: 2, agi: 5, int: 10, luk: 4, dmgType: 'magic', ranged: true },
  solenne:  { str: 3, agi: 4, int: 9, luk: 5, dmgType: 'magic', ranged: true },
  // V10 orb-mage elves: Invo L1 = HP 100 / SPD 252 / 0.46 s (magic Mage, control), Zenvoker L1 = HP 100 / SPD 252 / 0.46 s (magic Mage, zone)
  invo:     { str: 2, agi: 5, int: 10, luk: 4, dmgType: 'magic', ranged: true },
  zenvoker: { str: 2, agi: 4, int: 10, luk: 5, dmgType: 'magic', ranged: true },
  // V10 Brynn: L1 = HP 150 / SPD 255 / 0.46 s two-hit combo (physical melee Swordman, frontline support)
  brynn:    { str: 7, agi: 6, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  // V10 Raija: L1 = HP 96 / SPD 252 / 0.46 s (fragile magic Mage, lightning burst)
  raija:    { str: 2, agi: 5, int: 10, luk: 4, dmgType: 'magic', ranged: true },
  // V10 Ayame: L1 = HP 120 / SPD 285 / 0.26 s twin stabs (physical melee Thief, poison)
  ayame:    { str: 6, agi: 9, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  // V10 Tobin: L1 = HP 100 / SPD 262 / 0.48 s crossbow (physical ranged Archer, gadgets)
  tobin:    { str: 6, agi: 8, int: 3, luk: 5, dmgType: 'physical', ranged: true },
  // V10 Barley: L1 = HP 140 / SPD 255 / 0.5 s mace (physical melee Merchant, support heals + Kuri)
  barley:   { str: 7, agi: 4, int: 3, luk: 6, dmgType: 'physical', ranged: false },
  // V10 Nils: L1 = HP 175 / SPD 255 / 0.5 s abacus club (physical melee Merchant, support tank + Tofu)
  nils:     { str: 7, agi: 4, int: 3, luk: 6, dmgType: 'physical', ranged: false },
  // STORY Odo: L1 = HP 175 / SPD 240 / 0.55 s spear thrust (physical melee Spearman, tank / guard)
  odo:      { str: 8, agi: 3, int: 2, luk: 4, dmgType: 'physical', ranged: false },
  // STORY Nell: L1 = HP 105 / SPD 268 / 0.42 s slingshot (physical ranged Archer, control / support)
  nell:     { str: 4, agi: 8, int: 3, luk: 8, dmgType: 'physical', ranged: true },
  // V10 Oren: L1 = HP 140 / SPD 258 / 0.5 s mallet (physical melee Acolyte, battle priest: stealth opener + crit blessing)
  oren:     { str: 7, agi: 5, int: 3, luk: 7, dmgType: 'physical', ranged: false },
  // V10 Aurel: L1 = HP 160 / SPD 255 / 0.48 s flail (physical melee Acolyte, crit priest; Halo Mercy heals floor(INT / 2))
  aurel:    { str: 6, agi: 4, int: 9, luk: 8, dmgType: 'physical', ranged: false },
  // V10 Corin: L1 = HP 175 / SPD 262 / 0.5 s staff-mace (physical melee Acolyte, cleanse + haste support)
  corin:    { str: 6, agi: 5, int: 7, luk: 6, dmgType: 'physical', ranged: false },
  // V10 Celine: L1 = HP 165 / SPD 252 / 0.5 s round mace (physical melee Acolyte, healing link + sanctuary)
  celine:   { str: 6, agi: 4, int: 8, luk: 6, dmgType: 'physical', ranged: false },
  // MAIN JOB #1 Swordman: L1 = HP 165 / SPD 258 / 0.42 s sword (physical melee, Leap Slam = 50 + 4 x STR)
  swordman: { str: 8, agi: 5, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  // MAIN JOB #2 THIEF: L1 = HP 160 / SPD 272 / 0.34 s twin daggers (physical melee, luck + double attacks)
  thief:    { str: 5, agi: 8, int: 2, luk: 7, dmgType: 'physical', ranged: false },
  // MAIN JOB #3 MAGE: Flame / Frost L1 = HP 105 / SPD 252 / 0.46 s (magic ranged)
  magefire: { str: 2, agi: 4, int: 9, luk: 5, dmgType: 'magic', ranged: true },
  mageice:  { str: 2, agi: 4, int: 9, luk: 5, dmgType: 'magic', ranged: true },
  // MAIN JOB #4 ACOLYTE: Grace / Ward L1 = HP 140 / 145 (physical melee support; Mend = 30 + 3 x INT)
  acograce: { str: 5, agi: 4, int: 9, luk: 5, dmgType: 'physical', ranged: false },
  acoward:  { str: 5, agi: 4, int: 9, luk: 5, dmgType: 'physical', ranged: false },
  // MAIN JOB #5 ARCHER: L1 = HP 112 / SPD 268 / 0.42 s bow (physical ranged)
  archer:   { str: 5, agi: 8, int: 2, luk: 6, dmgType: 'physical', ranged: true },
  // MyTeam Warlords MAIN JOB GUNNER: L1 = HP 115 / SPD 262 / 0.4 s twin pistols (physical ranged)
  gunner:   { str: 5, agi: 8, int: 2, luk: 7, dmgType: 'physical', ranged: true },
  // MyTeam Warlords MAIN JOB BOMBER: L1 = HP 125 / SPD 255 / 0.75 s lobbed bombs with splash (physical ranged)
  bomber:   { str: 6, agi: 5, int: 4, luk: 6, dmgType: 'physical', ranged: true },
  jiangwei: { str: 6, agi: 5, int: 5, luk: 5, dmgType: 'physical', ranged: true },
  dianwei:  { str: 9, agi: 4, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  xuzhu:    { str: 10, agi: 2, int: 1, luk: 4, dmgType: 'physical', ranged: false },
  gongsunkang: { str: 10, agi: 2, int: 1, luk: 3, dmgType: 'physical', ranged: false },
  guanhai:  { str: 9, agi: 5, int: 2, luk: 4, dmgType: 'physical', ranged: false },
  dengmao:  { str: 6, agi: 9, int: 2, luk: 6, dmgType: 'physical', ranged: true },
  zhangjiao: { str: 2, agi: 4, int: 11, luk: 4, dmgType: 'magic', ranged: true },
  zhangbao: { str: 10, agi: 4, int: 2, luk: 6, dmgType: 'physical', ranged: false },
  zhangliang: { str: 6, agi: 9, int: 3, luk: 5, dmgType: 'physical', ranged: true },
  liaohua:  { str: 6, agi: 9, int: 2, luk: 6, dmgType: 'physical', ranged: true },
  yujin:    { str: 6, agi: 3, int: 3, luk: 4, dmgType: 'physical', ranged: false },
  jiangqin: { str: 8, agi: 5, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  dongmin:  { str: 5, agi: 3, int: 3, luk: 4, dmgType: 'physical', ranged: false },
  caoren:   { str: 5, agi: 3, int: 4, luk: 4, dmgType: 'physical', ranged: false },
  heyi:     { str: 7, agi: 4, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  gongsunyuan: { str: 7, agi: 5, int: 3, luk: 4, dmgType: 'physical', ranged: false },
  mengyou:   { str: 7, agi: 5, int: 4, luk: 4, dmgType: 'physical', ranged: false },
  yuanxi:   { str: 7, agi: 6, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  caocao:   { str: 6, agi: 4, int: 7, luk: 5, dmgType: 'physical', ranged: false },
  weiyan:   { str: 6, agi: 8, int: 1, luk: 6, dmgType: 'physical', ranged: false },
  // MyTeam Warlords MAIN JOB SPEARMAN: L1 = HP 150 / SPD 255 / 0.55 s piercing thrust (physical melee reach)
  spearman: { str: 8, agi: 6, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  // MyTeam Warlords MAIN JOB SWORD + SHIELD: L1 = HP 185 / SPD 248 / 0.5 s sword cut (physical melee tank)
  shieldman: { str: 6, agi: 4, int: 2, luk: 5, dmgType: 'physical', ranged: false },
  // MAIN JOB #6 MERCHANT: L1 = HP 150 / SPD 255 / 0.5 s hammer (physical melee bruiser; Coin Crash = 35 + 4 x STR)
  merchant: { str: 8, agi: 4, int: 3, luk: 6, dmgType: 'physical', ranged: false },
  // V8 sword (physical melee Swordmen): Rook L1 = HP 145 / SPD 262 / 0.34 s, Sylas HP 165 / SPD 250 / 0.42 s,
  // Hrolf HP 185 / SPD 245 / 0.5 s, Morgash HP 175 / SPD 248 / 0.46 s
  rook:     { str: 6,  agi: 8, int: 2,  luk: 6, dmgType: 'physical', ranged: false },
  sylas:    { str: 8,  agi: 5, int: 4,  luk: 4, dmgType: 'physical', ranged: false },
  hrolf:    { str: 9,  agi: 4, int: 1,  luk: 4, dmgType: 'physical', ranged: false },
  morgash:  { str: 9,  agi: 5, int: 2,  luk: 3, dmgType: 'physical', ranged: false },
  // V8 gunner: Durgan L1 = HP 170 / SPD 235 / 0.8 s, Rurik HP 140 / SPD 240 / 0.6 s, Harok HP 125 / SPD 245 / 0.8 s
  durgan:   { str: 9,  agi: 3, int: 2,  luk: 4, dmgType: 'physical', ranged: true },
  rurik:    { str: 7,  agi: 5, int: 4,  luk: 4, dmgType: 'physical', ranged: true },
  hawke:    { str: 6,  agi: 7, int: 2,  luk: 6, dmgType: 'physical', ranged: true },
  // V8 mage: Nova L1 = HP 105 / SPD 255 / 0.5 s, Emma HP 98 / SPD 258 / 0.42 s, Mary HP 102 / SPD 255 / 0.45 s
  nive:     { str: 2,  agi: 4, int: 9,  luk: 4, dmgType: 'magic', ranged: true },
  nyx:      { str: 2,  agi: 5, int: 9,  luk: 4, dmgType: 'magic', ranged: true },
  coralie:  { str: 3,  agi: 4, int: 9,  luk: 4, dmgType: 'magic', ranged: true },
  // V8 nature: Alice L1 = HP 115 / SPD 255 / 0.48 s (acolyte), Isabel L1 = HP 105 / SPD 255 / 0.45 s (mage + bear)
  celeste:  { str: 3,  agi: 4, int: 8,  luk: 5, dmgType: 'magic', ranged: true },
  briar:    { str: 2,  agi: 4, int: 9,  luk: 4, dmgType: 'magic', ranged: true },
  // V8 thief (physical): Alex L1 = HP 105 / SPD 275 / 0.36 s, Vesper 110 / 265 / 0.42, Kitty 115 / 290 / 0.28,
  // Hana 120 / 270 / 0.48, Mei 115 / 285 / 0.23, Zahra 120 / 280 / 0.32 (Alex / Vesper / Hana throw = ranged; Mei melee)
  jinx:     { str: 5,  agi: 8, int: 2,  luk: 7, dmgType: 'physical', ranged: true },
  vesper:   { str: 6,  agi: 8, int: 2,  luk: 5, dmgType: 'physical', ranged: true },
  kit:      { str: 6,  agi: 9, int: 1,  luk: 8, dmgType: 'physical', ranged: false },
  hana:     { str: 5,  agi: 7, int: 4,  luk: 5, dmgType: 'physical', ranged: true },
  mei:      { str: 5,  agi: 9, int: 2,  luk: 6, dmgType: 'physical', ranged: false },   // melee twin swords since 2026-10-18
  zahra:    { str: 7,  agi: 8, int: 1,  luk: 5, dmgType: 'physical', ranged: false },
};
const DEFAULT_PRIMARY = { str: 5, agi: 5, int: 5, luk: 3, dmgType: 'physical', ranged: false };

/** Per-point gains (§1) and rules (§2). */
export const STAT_RULES = {
  hpPerStr: 5, atkPerStr: 3, defPerStr: 1, mdefPerStr: 1,
  spdPerAgi: 5, aspdPer10Agi: 0.05, aspdFloor: 0.4, aspdRef: 0.5,
  matkPerInt: 5, mdefPerInt: 2, spdPerInt: 1,
  luckyPerLuk: 1, ldsPerLuk: 0.05, ldsMaxSummons: 99, maxSummons: 99, luckyMax: 100,   // V5.1: summons uncapped (LDS + pets)
  crit: 0.05, maxLevel: 30, apPerLevel: 2,
};
const R = STAT_RULES;

function buildBase() {
  const out = {};
  const ids = new Set([...Object.keys(PRIMARY), ...Object.keys(HEROES)]);
  for (const id of ids) {
    const h = HEROES[id] || {};
    // dev Balance Editor (data/overrides.js): hero._primary {str, agi, int, luk} replaces the class primaries
    const pr = PRIMARY[id] || PRIMARY[h.kitId] || DEFAULT_PRIMARY;   // kitId: captive generals use their base hero's primaries
    const p = h._primary ? Object.assign({}, pr, h._primary) : pr;
    const rate = (h.stats && h.stats.basic && h.stats.basic.rate) || 0.45;
    out[id] = {
      str: p.str, agi: p.agi, int: p.int, luk: p.luk, dmgType: p.dmgType, ranged: p.ranged,
      classHP: (h.hp || 120) - R.hpPerStr * p.str,
      classSPD: (h.speed || 250) - R.spdPerAgi * p.agi - R.spdPerInt * p.int,
      classASPD: rate,
    };
  }
  return out;
}
export const HERO_BASE = buildBase();

// pets (§8): data/pets.js PETS, read LIVE (balance overrides patch PETS[id].stats in place). Fix 2026-11-01: was a lazy
// dynamic import + a hard-coded fallback table, so any build computed before that import resolved (and every Node tool /
// the server) used the OLD shipped numbers instead of the หลังบ้าน values.
/** Flat stat bonus of a pet id (or pet object). */
export function petStats(pet) {
  if (!pet) return null;
  if (typeof pet === 'object') return pet.stats || null;
  const def = PETS[pet];
  return (def && def.stats) || null;
}

const KEYS = ['atk', 'matk', 'def', 'mdef', 'hp', 'spd', 'aspd', 'lucky', 'str', 'agi', 'int', 'luk', 'crit', 'lds'];
const ALIAS = { m_atk: 'matk', mAtk: 'matk', m_def: 'mdef', mDef: 'mdef', luck: 'luk', speed: 'spd', maxHp: 'hp', luckyPct: 'lucky' };

/** Normalized flat stats of one item instance ({stats:{...}} or a bare stats object). ASPD is returned as a positive
 *  reduction in seconds (items may store it as -0.03 or 0.03). */
export function itemStats(item) {
  const out = {};
  for (const k of KEYS) out[k] = 0;
  // Blacksmith: an upgraded (+N) / optioned instance counts with its forged stats (data/items.js forgedStats)
  const s = item && (item.plus || item.opts) && item.stats ? forgedStats(item) : item && (item.stats || item.rolled || item);
  if (!s || typeof s !== 'object') return out;
  for (const k0 of Object.keys(s)) {
    const k = ALIAS[k0] || k0, v = +s[k0];
    if (!(k in out) || !Number.isFinite(v)) continue;
    out[k] += k === 'aspd' ? Math.abs(v) : v;
  }
  return out;
}

const PCT_STATS = ['hp', 'atk', 'matk', 'def', 'mdef', 'spd'];
function addInto(acc, s) { if (s) for (const k of KEYS) { const v = +s[k]; if (Number.isFinite(v)) acc[k] += k === 'aspd' ? Math.abs(v) : v; } }

/**
 * Full stat sheet of a hero with an optional build (§2). Unknown hero ids fall back to neutral primaries.
 */
const r0 = (S, S0, k) => (S0[k] > 0 && S[k] > 0 ? S[k] / S0[k] : 1);
export function computeStats(heroId, build) {
  const B = HERO_BASE[heroId] || HERO_BASE.bram;
  const b = build || {};
  const al = b.alloc || {};
  const gear = {};
  for (const k of KEYS) gear[k] = 0;
  const items = Array.isArray(b.items) ? b.items : b.items && typeof b.items === 'object' ? Object.values(b.items) : [];
  const forge = { crit: 0, monster: 0, boss: 0, human: 0 };   // Blacksmith option % (combat.js dealDamage)
  for (const it of items) if (it) addInto(gear, itemStats(it));
  // Blacksmith random options (MTW pools, data/items.js optionBonus, 2026-11-01): main stats count inside the sheet like spent points,
  // combat stats flat (= profile.battleSheet), ASPD = seconds off the basic attack (game/player.js), monster / boss / human % -> forge
  const OB = optionBonus(items);
  for (const k of ['monster', 'boss', 'human']) forge[k] += OB.race[k];
  if (!b.mtw && +b.premiumMain > 0) for (const k of MAIN_STATS) OB.base[k] = (OB.base[k] || 0) + +b.premiumMain;   // Jinli's Premium buff on a server-cleaned World Boss build (a build with .mtw has it in its sheet already)
  const obBase = Object.keys(OB.base).length ? OB.base : null;
  // Balance Editor Items tab: passive effects of a piece (EQUIPMENT[base].effects; none on shipped gear):
  //   crit / monster / boss / human (% points, like the forge options), lifesteal / thorns (% of damage, combat.js),
  //   pct {stat: hp | atk | matk | def | mdef | spd} (+% of that final stat)
  const procs = { lifesteal: 0, thorns: 0 }, pct = {};
  for (const it of items) {
    const ef = it && (it.effects || (it.base && EQUIPMENT[it.base] && EQUIPMENT[it.base].effects));   // it.effects: the hunt set bonus (game/hunt_equip.js)
    if (!Array.isArray(ef)) continue;
    for (const e of ef) {
      const v = +e.v || 0;
      if (e.type in forge) forge[e.type] += v;
      else if (e.type in procs) procs[e.type] += v;
      else if (e.type === 'pct' && PCT_STATS.includes(e.stat)) pct[e.stat] = (pct[e.stat] || 0) + v;
    }
  }
  const pm = (k, x) => (pct[k] ? x * (1 + pct[k] / 100) : x);
  const pet = petStats(b.pet);
  const petSummons = pet && Number.isFinite(+pet.summons) ? Math.max(0, Math.floor(+pet.summons)) : 0;   // V5 pets: +1 Summon
  // PET BONUS (fix 2026-11-01, user: "มันยังไม่เพิ่มพลังจริงๆในเกมหลัก"): a sheet hero (every hero with a DB row, dbBattle) gets the
  // pet as hero page numbers (data/pets.js petSheetBonus): MaxHP / Damage / M.Dmg / Armor / M.Def / Hit ... / Lucky added FLAT to the
  // final battle numbers below (= profile.battleSheet, the hero page), main stats (STR ...) inside the sheet (mtw/hero_sheet.js
  // sheetStats), move speed / attack speed through the old gear path. Before, the pet went into the OLD gear units here: its
  // ATK / Lucky / Crit never reached the sheet numbers that hit (sheetPower, cs.sheet), its HP was scaled by the DB ratio
  // (+15 HP -> about +200) and the hero page showed none of it.
  const D0 = dbBattle(heroId), PB = D0 ? petSheetBonus(pet) : null;
  if (pet && !PB) addInto(gear, itemStats(pet));   // hero without a sheet (none today): old units
  else if (PB) {
    gear.spd += PB.spd; gear.aspd += PB.aspd;
    if (!b.mtw) for (const [k, K2] of [['str', 'STR'], ['agi', 'AGI'], ['int', 'INT'], ['luk', 'LUK']]) gear[k] += PB.base[K2] || 0;   // no sheet carried (server-cleaned PvP builds, CPU builds): main stats through the old units
  }
  const n = (v) => (Number.isFinite(+v) ? Math.max(0, +v) : 0);
  const str = B.str + n(al.str) + gear.str, agi = B.agi + n(al.agi) + gear.agi;
  const int = B.int + n(al.int) + gear.int, luk = B.luk + n(al.luk) + gear.luk;
  const hp = Math.max(1, Math.round(pm('hp', B.classHP + R.hpPerStr * str + gear.hp)));
  const atk = pm('atk', R.atkPerStr * str + gear.atk);
  const matk = pm('matk', R.matkPerInt * int + gear.matk);
  const def = pm('def', R.defPerStr * str + gear.def);
  const mdef = pm('mdef', R.mdefPerStr * str + R.mdefPerInt * int + gear.mdef);
  const spd = pm('spd', B.classSPD + R.spdPerAgi * agi + R.spdPerInt * int + gear.spd);
  // literal rule: every 10 AGI lowers ASPD by 0.05 s (gear ASPD subtracts directly); floor 40 % of the class rate
  const aspd = Math.max(B.classASPD * R.aspdFloor, B.classASPD - (R.aspdPer10Agi * Math.floor(agi / 10) + gear.aspd));
  let lucky = Math.max(0, Math.min(R.luckyMax, R.luckyPerLuk * luk + gear.lucky));
  const lds = R.ldsPerLuk * luk + gear.lds;
  const magic = B.dmgType === 'magic';
  const power1 = magic ? R.matkPerInt * B.int : R.atkPerStr * B.str;
  // database heroes (src/mtw/db_battle.js): level-1 hp / atk / matk / def / mdef / speed / ASPD come from their DB row;
  // levels, AP and gear still grow them by the same ratio as the old numbers (old value now / old level-1 value)
  const D = D0;
  let hpF = hp, atkF = atk, matkF = matk, defF = def, mdefF = mdef, spdF = spd, aspdF = aspd;
  if (D) {
    const g = (now, one) => (one > 0 ? now / one : 1);
    hpF = Math.max(1, Math.round(D.hp * g(hp, B.classHP + R.hpPerStr * B.str)));
    atkF = D.atk * g(atk, R.atkPerStr * B.str); matkF = D.matk * g(matk, R.matkPerInt * B.int);
    defF = D.def + (def - R.defPerStr * B.str); mdefF = D.mdef + (mdef - (R.mdefPerStr * B.str + R.mdefPerInt * B.int));
    spdF = D.spd + (spd - (B.classSPD + R.spdPerAgi * B.agi + R.spdPerInt * B.int));
    aspdF = Math.max(B.classASPD * R.aspdFloor, B.classASPD * D.aspdMul - (B.classASPD - aspd));
  }
  // GEAR = A FIXED AMOUNT (fix 2026-11-06, user: "หาตัวคูณทุกตัวที่แอบใส่กับค่าพลัง ... แก้ทั้ง 4 จุด"): what gear (and item main stats) add over the
  // bare DB row, as flat numbers - added once below, never multiplied again by the traits / points ratio or used as a ratio of the sheet.
  // 1:1 (user 2026-11-06: "มันต้อง บวก damage"): a piece's atk / matk / def / mdef / hp ARE Damage / M.Dmg / Armor / M.Def / MaxHP; item main stats
  // (STR / AGI / INT / LUK + spent old points) go through the hero page table (mtw/stats.js STAT_FROM_BASE)
  let gearAdd = null;
  if (D) {
    gearAdd = { hp: gear.hp, atk: gear.atk, matk: gear.matk, def: gear.def, mdef: gear.mdef };
    const to = { MaxHP: 'hp', Damage: 'atk', 'M.Dmg': 'matk', Armor: 'def', 'M.Def': 'mdef' };
    for (const [bk, gk] of [['STR', 'str'], ['AGI', 'agi'], ['INT', 'int'], ['LUK', 'luk']]) {
      const v = (gear[gk] || 0) + n(al[gk]); if (!v) continue;
      for (const [ck, per] of Object.entries(STAT_FROM_BASE[bk] || {})) if (to[ck]) gearAdd[to[ck]] += v * per;
    }
    hpF = Math.max(1, Math.round(D.hp + gearAdd.hp)); atkF = D.atk + gearAdd.atk; matkF = D.matk + gearAdd.matk; defF = D.def + gearAdd.def; mdefF = D.mdef + gearAdd.mdef;
  }
  // HERO PAGE SHEET (fix 2026-10-25, user: "ค่าพลังยังใช้ไม่ได้จริงหรอในการต่อสู้"): the adventurer's copy of the hero (rolled traits +
  // spent stat points, mtw/hero_sheet.js sheetStats, carried by profile.heroBuild .mtw) scales the battle numbers by its ratio to the
  // bare database row (.mtw.base), so +STR on the page = more damage here; Critical / Lucky points add on top.
  let sheetCrit = 0;
  const S = b.mtw, S0 = S && S.base, SB = (S && S.bare) || S;   // SB = the sheet without gear (the gear already sits in atkF / defF ...)
  // a sheet value over the bare row: x ratio, or + difference when the row has none of it (fix 2026-11-01: a trait Armor+30 on a 0-Armor
  // row, or Armor-10 taking it to 0, used to count as x1 = no change)
  const scale = (v, A, A0, k) => (A0[k] > 0 ? v * Math.max(0, +A[k] || 0) / A0[k] : v + (+A[k] || 0) - (+A0[k] || 0));
  if (S && S0) {
    // the hero page sheet WITH gear + options (profile.battleSheet, flat gear) IS the battle number - MaxHP / Damage / M.Dmg / Armor / M.Def
    // exactly as the page shows them (was: the gear ratio x the page ratio, so battle HP / Armor never matched the page)
    const num = (k, d) => (Number.isFinite(+S[k]) ? +S[k] : d);
    hpF = Math.max(1, Math.round(num('MaxHP', hpF))); atkF = num('Damage', atkF); matkF = num('M.Dmg', matkF); defF = num('Armor', defF); mdefF = num('M.Def', mdefF);
    spdF += ((S.Speed || 0) - (S0.Speed || 0)) * 0.5;
  }
  // SERVER-CLEANED BUILDS (PvP opponents, World Boss, CPU builds: no .mtw sheet): build.traits = the hero's Status trait ids (Sk221-270,
  // profile.heroBuild) -> the DB row sheet with those traits over the bare row, the same steps as above (user 2026-11-01)
  let TW = null, TW0 = null;
  const tIds = !S && D && Array.isArray(b.traits) ? b.traits.filter(isStatusTrait).slice(0, 3) : [];
  if (tIds.length || (!S && D && obBase)) {   // + the main-stat random options of a server-cleaned build (they ride on its items)
    TW0 = D.sheet; TW = mtwSheet({ no: D.no, background: tIds[0] || null, personality: tIds.slice(1), noSkills: !!DB_ROW[heroId] }, obBase ? [obBase] : []);
    // the traits' sheet over the bare row x the bare row, then the gear FLAT on top (was: the gear share multiplied by the trait ratio too)
    const GA = gearAdd || { hp: 0, atk: 0, matk: 0, def: 0, mdef: 0 };
    hpF = Math.max(1, Math.round(scale(D.hp, TW, TW0, 'MaxHP') + GA.hp)); atkF = scale(D.atk, TW, TW0, 'Damage') + GA.atk; matkF = scale(D.matk, TW, TW0, 'M.Dmg') + GA.matk;
    defF = scale(D.def, TW, TW0, 'Armor') + GA.def; mdefF = scale(D.mdef, TW, TW0, 'M.Def') + GA.mdef;
    spdF += ((TW.Speed || 0) - (TW0.Speed || 0)) * 0.5;
  }
  // ASPD / Spell of the Status traits (user 2026-11-01): the hero page ASPD (attacks faster: interval x old / new) and Spell (skill cooldown
  // + ult gauge x (1 + Spell / 100), mtw/stats.js battleNumbers) - only the traits' own share, so spent points / gear keep their old effect
  let spellMul = 1;
  {
    const A = SB || TW, tp0 = A && A.traitPart;
    // + the share of the main-stat random options (AGI / SPD -> ASPD, DEX / INT / SPD -> Spell, mtw/stats.js STAT_FROM_BASE): they are in
    // A (sheetStats / TW) like the traits, so the battle attacks / casts faster by the same page ratio (2026-11-01)
    const tp = tp0 && obBase ? Object.assign({}, tp0) : tp0;
    if (tp && obBase) for (const bk in obBase) for (const [ck, per] of Object.entries(STAT_FROM_BASE[bk] || {})) if (ck === 'ASPD' || ck === 'Spell') tp[ck] = (tp[ck] || 0) + obBase[bk] * per;
    if (A && tp && (tp.ASPD || tp.Spell)) {
      const a1 = Math.max(0.1, +A.ASPD || 0), a0 = Math.max(0.1, a1 - tp.ASPD);
      aspdF *= a0 / a1;
      const sp = (v) => 1 + Math.min(100, Math.max(0, v)) / 100;
      spellMul = sp(+A.Spell || 0) / sp((+A.Spell || 0) - tp.Spell);
    }
  }
  // REAL attack number (data/config.js ENEMY_SCALE): the hero page Damage / M.Dmg (traits + points) grown by levels and gear
  // the same way as the battle ATK (atkF / its level-1 value); null = a hero without a stat sheet (old heroes)
  // '%' passives (Hunt Book buffs, editor item effects): + that % of the final number; a page sheet (S) has them already (profile.battleSheet)
  if (D && !S) { hpF = Math.max(1, Math.round(pm('hp', hpF))); atkF = pm('atk', atkF); matkF = pm('matk', matkF); defF = pm('def', defF); mdefF = pm('mdef', mdefF); }
  let sheetPower = null;
  const sheetRowStats = S || (D ? (TW ? { Damage: TW.Damage * K.atk, 'M.Dmg': TW['M.Dmg'] * K.matk } : { Damage: D.atk * K.atk, 'M.Dmg': D.matk * K.matk }) : null);
  if (sheetRowStats) {
    const tr = (k) => (TW ? scale(1, TW, TW0, k) : 1);   // the traits are already in TW's Damage: take them back out of the growth
    const grow = magic ? matkF / Math.max(0.01, (D ? D.matk : R.matkPerInt * B.int) * (S && S0 ? r0(S, S0, 'M.Dmg') : tr('M.Dmg'))) : atkF / Math.max(0.01, (D ? D.atk : R.atkPerStr * B.str) * (S && S0 ? r0(S, S0, 'Damage') : tr('Damage')));
    // a hero page sheet (S, gear included: profile.battleSheet) IS the number that hits - no level / gear multiplier on top (user 2026-10-25)
    // no sheet carried (PvP opponents, World Boss, CPU builds): the row / trait sheet + the gear FLAT (fix 2026-11-06: it was x grow = the
    // gear's ratio over the Lv 1 numbers, so a basic bow made the whole number +50 %)
    void grow;
    sheetPower = S ? (magic ? S['M.Dmg'] : S.Damage) : (magic ? pm('matk', sheetRowStats['M.Dmg'] + (gearAdd ? gearAdd.matk : 0)) : pm('atk', sheetRowStats.Damage + (gearAdd ? gearAdd.atk : 0)));
  }
  // CRITICAL / LUCKY (user 2026-10-25: "โอกาส Critical = Critical ผู้โจมตี − Lucky เป้าหมาย", "Lucky = ค่าต้านโอกาส Critical ของศัตรู"):
  // a hero with a sheet crits with its sheet Critical %, and its sheet Lucky takes points off an attacker's crit chance (combat.js)
  const SC = S || TW || (D ? D.sheet : null);
  if (SC) sheetCrit = (SC.Critical || 0) / 100;
  let SCP = SC, sheetLucky = SC ? SC.Lucky || 0 : 0;
  if (PB && Object.keys(PB.sheet).length) {   // the pet's hero page numbers, flat on top (same as profile.battleSheet adds them)
    const P = PB.sheet, add = (k) => P[k] || 0;
    hpF = Math.max(1, Math.round(hpF + add('MaxHP'))); atkF += add('Damage'); matkF += add('M.Dmg'); defF += add('Armor'); mdefF += add('M.Def');
    if (sheetPower != null) sheetPower += magic ? add('M.Dmg') : add('Damage');
    if (SC) {
      SCP = Object.assign({}, SC);
      for (const k in P) if (typeof SCP[k] === 'number' || SCP[k] == null) SCP[k] = (SCP[k] || 0) + P[k];
      if (SCP.Lucky > 100) SCP.Lucky = 100;   // mtw/stats.js CAPS
      sheetCrit = (SCP.Critical || 0) / 100; sheetLucky = SCP.Lucky || 0;
    }
  }
  // RANDOM OPTIONS, combat stats (slots 2 / 3): flat, the same numbers profile.battleSheet adds on the hero page. A carried page sheet (S)
  // already holds Damage / M.Dmg (sheetPower) and Hit / Flee / Critical / Lucky / Block / Counter / Speed - only MaxHP / Armor / M.Def are
  // grown from the bare sheet (SB) above, so they are added here. Server-cleaned builds (PvP opponents, World Boss: no S) get all of them.
  const OS = OB.sheet, os = (k) => +OS[k] || 0;
  if (D && Object.keys(OS).length) {
    if (!S) { hpF = Math.max(1, Math.round(hpF + os('MaxHP'))); defF += os('Armor'); mdefF += os('M.Def'); }   // a page sheet (S) holds them already (profile.battleSheet withOptionSheet)
    if (!S) {
      atkF += os('Damage'); matkF += os('M.Dmg');
      if (sheetPower != null) sheetPower += magic ? os('M.Dmg') : os('Damage');
      spdF += os('Speed') * 0.5;   // Speed x 0.5 px/s (as the page Speed above)
      if (SCP) {
        SCP = Object.assign({}, SCP);
        for (const k of ['Hit', 'Flee', 'Critical', 'Lucky', 'Block', 'Counter', 'Speed']) if (os(k)) SCP[k] = (+SCP[k] || 0) + os(k);
        if (SCP.Lucky > 100) SCP.Lucky = 100;   // mtw/stats.js CAPS
        sheetCrit = (SCP.Critical || 0) / 100; sheetLucky = SCP.Lucky || 0;
      }
    }
  } else if (!D && OS.Critical) forge.crit += OS.Critical;   // a hero without a sheet (none today): Critical as the old forge %
  const power = magic ? matkF : atkF;
  return {
    heroId, level: Math.max(1, Math.min(R.maxLevel, Math.floor(+b.level || 1))),
    str, agi, int, luk, hp: hpF, atk: atkF, matk: matkF, def: defF, mdef: mdefF, spd: spdF, aspd: aspdF, lucky, lds, dbNo: D ? D.no : null,
    // user 2026-10-20: summon slots come ONLY from "+1 Summon" items (pets); LDS no longer gives summons - it opens party slots
    summons: Math.min(R.maxSummons, petSummons), petSummons,
    spellMul, optAspd: OB.aspd, optBonus: OB, crit: R.crit + gear.crit, forge, procs, sheetCrit: SC ? sheetCrit : null, sheetLucky, sheet: SCP || null, petBonus: PB ? PB.sheet : null,
    dmgType: B.dmgType, ranged: B.ranged,
    sheetPower, power, power1, powerMul: power1 > 0 ? Math.max(0.1, power / power1) : 1,
    def1: R.defPerStr * B.str, mdef1: R.mdefPerStr * B.str + R.mdefPerInt * B.int,
    classASPD: B.classASPD, aspdMul: aspdF / B.classASPD,
  };
}

// ------------------------------------------------------------------ debug: synthetic builds (?herolevel=30 / --herolevel)
// AP spread by class (fractions of 2 AP per level above 1) and a synthetic gear set whose rarity follows the level.
const SPREAD = {
  tank: { str: 0.6, agi: 0.2, int: 0, luk: 0.2 },
  shooter: { str: 0.45, agi: 0.35, int: 0, luk: 0.2 },
  caster: { str: 0.1, agi: 0.15, int: 0.55, luk: 0.2 },
};
const ROLE = { bram: 'tank', brakka: 'tank', fen: 'shooter', garrick: 'shooter', thorgar: 'shooter', rei: 'shooter', milo: 'shooter', rook: 'shooter', sylas: 'tank', hrolf: 'tank', morgash: 'tank' };
Object.assign(ROLE, { durgan: 'shooter', rurik: 'shooter', hawke: 'shooter' });   // V8 gunner
Object.assign(ROLE, { jinx: 'shooter', vesper: 'shooter', kit: 'shooter', hana: 'shooter', mei: 'shooter', zahra: 'shooter' });   // V8 thief
const RARITY_K = { none: -1, common: 0, rare: 1 / 3, epic: 2 / 3, legendary: 1 };
const lerp = (a, b, k) => Math.round(a + (b - a) * k);

/** Synthetic build for sims / screenshots: level L, AP spread by class, gear of `gear` rarity (default by level:
 *  <8 common, <16 rare, <24 epic, else legendary; 'none' = no gear) and a class pet. */
export function debugBuild(heroId, level, gear) {
  const L = Math.max(1, Math.min(R.maxLevel, Math.floor(+level || 1)));
  const role = ROLE[heroId] || 'caster', sp = SPREAD[role];
  const ap = (L - 1) * R.apPerLevel;
  const alloc = { str: 0, agi: 0, int: 0, luk: 0 };
  let used = 0;
  for (const k of ['str', 'agi', 'int', 'luk']) { alloc[k] = Math.floor(ap * sp[k]); used += alloc[k]; }
  alloc[role === 'caster' ? 'int' : 'str'] += ap - used;
  if (L <= 1) return { level: 1, alloc, items: [], pet: null };
  const rar = gear || (L < 8 ? 'common' : L < 16 ? 'rare' : L < 24 ? 'epic' : 'legendary');
  const k = RARITY_K[rar] != null ? RARITY_K[rar] : 0;
  const magic = (HERO_BASE[heroId] || {}).dmgType === 'magic';
  // V10.1: every synthetic piece is tagged with a base the hero's CLASS may wear at level L (items.classKit); the
  // stats stay the synthetic level curve below (sims / screenshots keep their numbers)
  const kit = classKit((HEROES[heroId] || {}).class, L, magic, STARTER_WEAPON[heroId]);
  const items = k < 0 ? [] : [
    { slot: 'weapon', rarity: rar, stats: magic ? { matk: lerp(8, 90, k) } : { atk: lerp(5, 60, k) } },
    { slot: 'armor', rarity: rar, stats: magic ? { def: lerp(1, 10, k), mdef: lerp(2, 20, k), hp: lerp(15, 150, k) } : { def: lerp(2, 20, k), hp: lerp(15, 150, k) } },
    { slot: 'cloak', rarity: rar, stats: { spd: lerp(5, 25, k), mdef: lerp(1, 12, k), lucky: lerp(1, 6, k) } },
    { slot: 'ring', rarity: rar, stats: magic ? { matk: lerp(3, 20, k) } : { atk: lerp(3, 20, k) } },
    { slot: 'accessory', rarity: rar, stats: { hp: lerp(10, 100, k), aspd: -(0.01 + 0.05 * k) } },
    { slot: 'gem', rarity: rar, stats: { [role === 'caster' ? 'int' : role === 'tank' ? 'str' : 'agi']: lerp(2, 10, k) } },
  ].map((it) => Object.assign({ base: kit[it.slot] }, it));
  const pet = role === 'tank' ? 'mochi' : heroId === 'rosa' ? 'hoot' : 'sparky';
  return { level: L, alloc, items, pet };
}

/** Average hero level of a run's party (run.players[].build.level; summons excluded). 1 without builds. */
export function partyLevel(run) {
  const ps = run && run.players;
  if (!ps || !ps.length) return 1;
  let s = 0;
  for (const p of ps) s += Math.max(1, Math.min(R.maxLevel, +(p && p.build && p.build.level) || 1));
  return s / ps.length;
}

/** Class-spread build without debug semantics (yellow-flag spirits fight at the party level: `classBuild(id, L, 'none')`). */
export const classBuild = debugBuild;

// ------------------------------------------------------------------ Shrine (config.js GRACE)
// The Shrine upgrades are camp-wide and apply to EVERY hero in every world through modifiers.js stat():
//   maxHp x (1 + Vitality), outgoing damage x (1 + Might). shrineBonus() mirrors exactly that so stat sheets
//   (scenes/heroes.js) can show the bonus as a green "+N" on top of computeStats() without double-applying it.
/** {hp, atk, matk, hpPct, dmgPct} flat Shrine bonus for a computeStats() sheet and a save.grace levels map.
 *  Uses game/shrine.js graceValue() (page 2+ levels are softer); `per` = old linear {id: perLevel} override. */
export function shrineBonus(cs, grace, per = null) {
  const gl = grace || {};
  const lv = (id) => Math.max(0, Math.floor(+gl[id] || 0));
  const val = (id) => (per ? lv(id) * (per[id] || 0) : graceValue(id, lv(id)));
  const hpPct = val('grace_vitality'), dmgPct = val('grace_might'), crit = val('grace_precision'), defPct = val('grace_glow'), mdefPct = val('grace_resolve');
  const s = cs || {};
  return {
    hp: Math.round((s.hp || 0) * hpPct), atk: Math.round((s.atk || 0) * dmgPct), matk: Math.round((s.matk || 0) * dmgPct), def: Math.round((s.def || 0) * defPct), mdef: Math.round((s.mdef || 0) * mdefPct),
    crit,   // Precision: + crit chance (fraction, added to the sheet's crit like modifiers.js stat('crit'))
    hpPct, dmgPct, defPct, mdefPct,
    slayerPct: val('grace_slayer'), stageHealPct: val('grace_guardian'), hastePct: val('grace_haste'),
  };
}
/** computeStats() sheet with the Shrine's sheet bonuses added (HP, ATK, M.ATK, CRIT) - what a hero really has in a
 *  world (lobby / expedition power). `grace` = save.grace. */
export function withShrine(cs, grace) {
  if (!cs) return cs;
  const sb = shrineBonus(cs, grace);
  return Object.assign({}, cs, { hp: cs.hp + sb.hp, atk: cs.atk + sb.atk, matk: cs.matk + sb.matk, def: (cs.def || 0) + sb.def, mdef: (cs.mdef || 0) + sb.mdef, crit: (cs.crit || 0) + sb.crit });
}
