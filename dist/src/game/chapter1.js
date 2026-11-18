// CHAPTER 1 - "The Yellow Turbans and the Old Well" (user 2026-10-25, plan docs/chapter1/chapter1_plan.md, approved: "แผนบทที่ 1
// ใช้ได้ เริ่มลงเกมตามแผนเลย"). The 30 stages of the Jizhou region (game/regions.js ji1..ji30) as march levels ch1_01..ch1_30
// (merged into game/march.js MARCH_LEVELS). Every stage = 3 fights on the same grassland strip (yt1 painting for now); the
// numbers grow stage by stage: foes per wave, waves per fight, elites, and POWER (x HP and x damage of every foe, game/march.js).
//   stage 10 boss Zhang Liang · stage 20 boss Zhang Bao · stage 30 boss Zhang Jiao (data/enemies_ch1.js CH1_BOSSES)
//   boss stages: after fight 2 a DUEL may happen (march_duel.js DUEL.chance) - the general is one of C101 / C139 / C140 / C143
//   stage 11 on: the plague-infected bandits (ytz2_1..5) join, more of them every stage
// 20 STAGES since 2026-10-29 (user: "เอาใส่ตัวเกมหลักได้ ระบบสู้ map ใหม่ ใส่พวกผ้าเหลืองทั้งหมด", "ไม่ตัด เนื้อเรื่องเก่าสิ", "อาจจะเป็น 20 ด่าน",
// "เนื้องเรื่องด่าน 1 2 3 ยังแจกตัวเหมือนเดิม"): the old 30 stages fold into 20 (CH1_FROM: new stage <- old stages; the folded stages' talk
// lines and story scenes are joined, nothing cut), bosses at 8 / 14 / 20, the side-view battle backgrounds (game/march.js) and the
// Yellow Turban drops (data/yt_items.js).
// Old 30-stage file: backup/ch1_20stages/chapter1.js.
// Progress lives in profile.ch1 = { cleared: highest stage won (0..20), pick: 'miko' | 'rosethief' | null, joined: [hero ids] }:
// stage n opens when n <= cleared + 1 (scenes/warmap.js). Story beats (talk) are short lines shown in the battle (march.js).
import { CH1_DUEL_POOL } from '../data/enemies_ch1.js';

// user 2026-10-28 "ปรับ บอทในด่าน 1-30 ให้อ่อนลง": heroes no longer get the DB row's secondary stats (mtw/stats.js DB_RULES:
// HP ~1/5, damage ~1/3 of before), so every Chapter 1 foe (regulars, elites, bosses, duel generals) gets x hp / x dmg on top of the
// stage power (game/march.js, march_duel.js). Tuned with tools/stage_sim.mjs (9 Shu heroes).
export const CH1_FOE = { hp: 0.35, dmg: 0.07 };   // 2026-10-29: hp 0.33 dmg 0.2 -> "เลือดเยอะขึ้น50%แต่ตีเบาลง50%" (0.495 / 0.1) -> "ทำบอทสะยาก ปรับให้ด่านง่ายลงอีกเท่านึง": HP x0.7 and damage x0.7 (about half as hard)
// stages 1-3 (user 2026-10-28: "ปรับด่าน 1-3 ให้ศัตรูตีเบาลง 50%"): foes' damage x this on top (regulars, elites, bosses, duels)
export const CH1_EARLY = { upTo: 3, dmg: 0.5 };
export const ch1FoeDmg = (L) => (L && L.ch1 ? CH1_FOE.dmg * (L.ch1 <= CH1_EARLY.upTo ? CH1_EARLY.dmg : 1) : (L && L.foeDmg) || 1);   // L.foeDmg: BATTLE TEST levels (march.js bt1..3)

const STRIP = ['bg/march/yt1_0', 'bg/march/yt1_1', 'bg/march/yt1_2', 'bg/march/yt1_3', 'bg/march/yt1_4'];
const X = [[0.0, 0.205], [0.40, 0.60], [0.80, 1.0]];   // the 3 fights along the strip (same cut as yt1)
const ALL = ['yt_spear', 'yt_archer', 'yt_raider', 'yt_greatsword', 'yt_shield', 'yt_bomber', 'yt_priest'];
const INF = ['ytz2_1', 'ytz2_2', 'ytz2_3', 'ytz2_5', 'ytzb_1', 'ytzb_2'];   // + the zombie wolf / boar

// no, pool (regulars, repeated = more often), foes per wave, waves per fight [1, 2, 3], elites of fight 2 / fight 3, power, boss
const ROWS_30 = [
  [1, ['yt_spear', 'yt_spear', 'yt_archer'], 2, [1, 1, 1], [], ['yt_captain'], 0.6],
  [2, ['yt_spear', 'yt_archer', 'yt_raider'], 3, [2, 2, 1], [], [], 0.7],
  [3, ['yt_spear', 'yt_archer', 'yt_raider', 'yt_greatsword'], 3, [2, 2, 2], [], [], 0.8],
  [4, ['yt_archer', 'yt_archer', 'yt_spear'], 4, [2, 2, 2], [], [], 0.85],
  [5, ['yt_raider', 'yt_greatsword', 'yt_shield'], 4, [2, 2, 2], [], ['yt_captain'], 0.9],
  [6, ['yt_spear', 'yt_archer', 'yt_shield', 'yt_bomber'], 4, [2, 3, 2], [], ['yt_captain'], 0.95],
  [7, ['yt_bomber', 'yt_bomber', 'yt_raider'], 5, [3, 3, 2], ['yt_brute'], ['yt_brute'], 1.0],
  [8, ['yt_shield', 'yt_greatsword', 'yt_priest'], 5, [3, 3, 2], ['yt_berserker'], ['yt_berserker'], 1.05],
  [9, ALL, 5, [3, 3, 3], ['yt_captain'], ['yt_sorcerer'], 1.1],
  [10, ALL, 6, [3, 3, 2], ['yt_general'], [], 1.15, 'ch1_zhangliang'],
  [11, ['yt_spear', 'yt_archer', 'yt_shield', 'ytz2_1'], 5, [3, 3, 3], [], ['yt_captain'], 1.2],
  [12, ['yt_archer', 'yt_raider', 'ytz2_1', 'ytz2_2', 'ytzb_1'], 5, [3, 3, 3], ['yt_captain'], ['yt_captain'], 1.25],
  [13, ['ytz2_1', 'ytz2_2', 'ytz2_2', 'ytzb_1'], 6, [3, 3, 3], ['yt_berserker'], ['yt_berserker'], 1.3],
  [14, ['yt_greatsword', 'yt_shield', 'ytz2_3'], 6, [3, 3, 3], ['yt_brute'], ['yt_brute'], 1.35],
  [15, ['yt_bomber', 'ytz2_3', 'ytz2_1'], 6, [3, 4, 3], ['yt_sorcerer'], ['yt_sorcerer'], 1.4],
  [16, ['ytz2_1', 'ytz2_2', 'ytz2_3', 'ytzb_2'], 6, [4, 4, 3], ['ytz2_4'], ['ytz2_4'], 1.45],
  [17, ['yt_priest', 'ytz2_2', 'ytz2_3'], 7, [4, 4, 3], ['yt_sorcerer'], ['ytz2_4'], 1.5],
  [18, ['yt_archer', 'yt_archer', 'ytz2_1', 'ytzb_1'], 7, [4, 4, 3], ['yt_berserker'], ['ytz2_4'], 1.55],
  [19, ['yt_spear', 'yt_shield', 'ytz2_1', 'ytz2_2', 'ytz2_3'], 7, [4, 4, 3], ['yt_general'], ['ytz2_4'], 1.6],
  [20, ALL.concat(INF), 7, [4, 4, 2], ['yt_general', 'ytz2_4'], [], 1.7, 'ch1_zhangbao'],
  [21, ['yt_raider', 'ytzb_1', 'ytz2_1', 'ytz2_2'], 7, [4, 4, 4], ['ytz2_4'], ['ytz2_4'], 1.8],
  [22, ['yt_shield', 'yt_greatsword', 'ytz2_1', 'ytz2_2'], 8, [4, 4, 4], ['yt_captain'], ['ytz2_4', 'ytzb_3'], 1.85],
  [23, ['ytz2_1', 'ytz2_2', 'ytz2_5', 'ytzb_2'], 8, [4, 4, 4], ['ytz2_4'], ['ytz2_4'], 1.9],
  [24, ['yt_archer', 'ytz2_3', 'ytz2_5'], 8, [4, 5, 4], ['yt_berserker'], ['ytz2_4'], 2.0],
  [25, ['ytz2_1', 'ytz2_5', 'ytz2_2'], 8, [5, 5, 4], ['yt_sorcerer'], ['ytz2_4', 'ytzb_3'], 2.1],
  [26, ['yt_bomber', 'ytz2_3', 'ytz2_3'], 9, [5, 5, 4], ['yt_brute'], ['ytz2_4', 'ytz2_4'], 2.2],
  [27, ALL.concat(INF), 9, [5, 5, 4], ['yt_general'], ['ytz2_4', 'ytz2_4'], 2.3],
  [28, ['ytz2_5', 'ytz2_2', 'ytz2_1', 'ytzb_1', 'ytzb_2'], 9, [5, 5, 5], ['yt_berserker', 'yt_berserker'], ['ytz2_4'], 2.4],
  [29, ALL.concat(INF), 9, [5, 6, 5], ['yt_captain', 'yt_sorcerer', 'ytz2_4'], ['yt_brute', 'yt_berserker', 'yt_general'], 2.5],
  [30, ALL.concat(INF), 10, [6, 6, 3], ['yt_general', 'yt_general', 'ytz2_4'], ['ytz2_4', 'ytzb_3'], 2.7, 'ch1_zhangjiao'],
];

// Story lines per stage (who = hero id for the portrait, or 'chief' / 'aunt' / 'villager' text-only). start = before fight 1,
// win = after the last fight. User story: dropped into the Three Kingdoms -> Liu Bei, Guan Yu, Zhang Fei free the villages from
// the Yellow Turbans; the bandits ate the dead and caught a plague; Zhang Jiao found that the old well's water wakes the dead -
// the healed must eat raw meat...
const LB = 'liubei', GY = 'guanyu', ZF = 'zhangfei';
const CH1_TALK_30 = {
  1: { start: [[LB, 'ตามข้ามา! โจรผ้าเหลืองอยู่หน้าทุ่งนี้เอง'], [ZF, 'ฮ่า! ให้ข้าเตียวหุยจัดการเอง!']] },
  2: { start: [[GY, 'หมู่บ้านดอกท้ออยู่ข้างหน้า ชาวบ้านถูกจับไว้'], [LB, 'ช่วยพวกเขาออกมาให้ได้!']] },
  3: { start: [[LB, 'โจรหนีไปทางชายหมู่บ้าน ตามไป!']] },
  // stages 4-30 (user 2026-10-25: "ตลอดระยะเวลา ผ่านด่าน 4-30 อยากให้มีบทพูด เพิ่ม เนื้อเรื่องเพิ่ม มีบทคุยกับของเล่าปี่กวนอูเตียวหุย
  // ให้รู้สึกเข้าถึงเนื้อเรื่อง"): start lines before fight 1 + win lines after the last fight, the three brothers talking all the way.
  4: { start: [[ZF, 'พี่ใหญ่! โจรพวกนี้ซ่อนพลธนูไว้หลังเนินเต็มเลย'], [GY, 'น้องสาม อย่าบุ่มบ่าม บุกตรงๆ จะโดนยิงพรุน'], [LB, 'ตีพลธนูก่อน แล้วค่อยไล่ทหารหอก!']],
       win: [[ZF, 'ฮ่าๆ เนินนี้เป็นของเราแล้ว!'], [LB, 'ดี! พักหายใจแล้วเดินทัพต่อ']] },
  5: { start: [['villager', 'พวกโจรหิวจัด ปล้นทุกอย่างที่กินได้...'], [LB, 'ชาวบ้านอดอยากเพราะพวกมัน... ข้าทนดูไม่ได้'], [GY, 'งั้นเอาเสบียงคืนมาให้หมด']],
       win: [[LB, 'แบ่งข้าวที่ยึดคืนได้ให้ชาวบ้านก่อน ทหารเรากินทีหลัง'], [ZF, 'พี่ใหญ่ใจดีเกินไปแล้ว... แต่ข้าชอบ!']] },
  6: { start: [[GY, 'มีทหารโล่กับพวกขว้างระเบิด ระวังไฟให้ดี'], [ZF, 'ระเบิดไฟงั้นรึ? ทวนข้าเร็วกว่าไฟอีก!']],
       win: [[GY, 'พวกมันเริ่มมีอาวุธดีขึ้น... มีคนส่งให้แน่'], [LB, 'เบื้องหลังโจรพวกนี้ต้องมีผู้นำที่ไม่ธรรมดา']] },
  7: { start: [[ZF, 'ไอ้ยักษ์นั่นตัวใหญ่กว่าข้าอีก!'], [GY, 'ตัวใหญ่ก็ล้มได้ ตัดขามันก่อน'], [LB, 'ระวังระเบิดที่มันขว้างมาด้วย!']],
       win: [[ZF, 'ใหญ่แค่ไหนก็ล้ม! ฮ่าๆๆ'], [GY, 'น้องสามทำได้ดี แต่แผลที่แขนนั่นไปให้หมอดูด้วย']] },
  8: { start: [[LB, 'นักบวชผ้าเหลืองสวดมนต์ปลุกใจทหาร พวกมันจึงไม่กลัวตาย'], [GY, 'ตัดหัวงูก่อน ล้มนักบวชให้ได้']],
       win: [[ZF, 'นักบวชพวกนี้พูดถึงฟ้าเหลือง ฟ้าเหลืองอะไรกัน?'], [LB, 'เตียวก๊กสอนว่าราชวงศ์ฮั่นสิ้นฟ้าแล้ว... ข้าไม่เชื่อ']] },
  9: { start: [[GY, 'หน้าค่ายใหญ่ของโจร ระวังพวกอีลิตให้ดี'], [ZF, 'ได้ยินว่าเตียวเหลียงน้องเตียวก๊กอยู่ข้างใน'], [LB, 'ตีค่ายหน้าให้แตก แล้วเราจะเจอมัน']],
       win: [[LB, 'ค่ายหน้าแตกแล้ว พรุ่งนี้ศึกใหญ่กับเตียวเหลียง'], [GY, 'คืนนี้ให้ทหารนอนเต็มอิ่ม ข้าจะเฝ้ายามเอง']] },
  10: { start: [['zhangliang', 'ข้าคือเตียวเหลียง แม่ทัพมนุษย์! ลูกธนูของข้าไม่เคยพลาด!'], [ZF, 'ปากดีนัก! ลงมาสู้กันตัวต่อตัว!'], [LB, 'ระวังลูกธนูของมัน กระจายกันเข้าไป!']],
        win: [[ZF, 'เตียวเหลียงหนีไปแล้ว! ไอ้ขี้ขลาด!'], [LB, 'ช่างมัน ชาวบ้านปลอดภัยก็พอ']] },
  11: { start: [['villager', 'ศพคนตายจากสงครามยังกองอยู่ในหมู่บ้าน... แล้วมันก็หายไป'], [ZF, 'อะไรนะ!? ใครมันเอาศพไป!'], [GY, 'รอยเท้าลากศพ... ไปทางค่ายโจร']],
        win: [[LB, 'ฝังศพที่เหลือให้หมด อย่าให้ใครเอาไปได้อีก'], [GY, 'ข้าจะคุมทหารขุดหลุมเอง']] },
  12: { start: [[GY, 'โจรพวกนี้ตัวมีก้อนเขียวม่วงงอก... มันกินศพเข้าไป!'], [ZF, 'แหวะ! ข้าไม่อยากให้ทวนข้าเปื้อนเลย'], [LB, 'อย่าให้มันกัดหรือข่วนโดนตัว!']],
        win: [[ZF, 'ฟันแล้วเลือดมันเป็นสีเขียว... นี่ยังเป็นคนอยู่รึเปล่า'], [LB, 'พวกเขาเคยเป็นคน... ข้าสงสารพวกเขา']] },
  13: { start: [[LB, 'พวกที่ติดเชื้อไม่รู้สึกเจ็บ อย่าประมาท'], [GY, 'ฟันให้ขาด อย่าให้มันลุกมาอีก'], [ZF, 'ข้าจะแทงจนมันลุกไม่ไหวเลย!']],
        win: [[GY, 'หมาป่าก็ติดเชื้อด้วย... โรคนี้ลามเร็วกว่าที่คิด'], [LB, 'ต้องหาต้นตอให้เจอก่อนจะสาย']] },
  14: { start: [[ZF, 'พวกดาบใหญ่กับโล่หนาอีกแล้ว! น่ารำคาญ!'], [GY, 'โล่หนาแต่ช้า อ้อมไปด้านหลัง'], [LB, 'น้องรองนำทัพซ้าย ข้านำทัพขวา!']],
        win: [[ZF, 'พี่รองฟันโล่ขาดทีเดียวเลย! สุดยอด!'], [GY, 'ง้าวมังกรเขียวไม่เคยทำให้ข้าผิดหวัง']] },
  15: { start: [['villager', 'เตียวก๊กตักน้ำบ่อโบราณไปแจกคนทั่วแคว้นแล้ว ใครป่วยก็ได้ดื่ม...'], [LB, 'ถ้าน้ำนั่นปลุกคนตายได้... มันต้องมีราคาที่ต้องจ่าย'], [GY, 'ห้ามทหารเราดื่มน้ำแปลกๆ เด็ดขาด']],
        win: [[ZF, 'ข้าดื่มแต่เหล้า ไม่ดื่มน้ำบ่อหรอก ฮ่าๆ'], [LB, 'น้องสาม... คราวนี้ข้าขอบคุณที่เจ้าชอบเหล้า']] },
  16: { start: [[GY, 'ทหารติดเชื้อตัวใหญ่นั่น ขนาดโดนธนูยังเดินต่อ'], [ZF, 'งั้นข้าจะแทงจนกว่ามันจะหยุด!'], [LB, 'รวมกำลังตีมันทีเดียว!']],
        win: [[LB, 'ตอนอยู่สวนท้อ เราสาบานว่าจะช่วยราษฎร... วันนี้ข้าเข้าใจคำนั้นมากขึ้น'], [GY, 'ไม่ได้เกิดวันเดียวกัน แต่ขอตายวันเดียวกัน'], [ZF, 'คำสาบานนั้นข้าจำได้ทุกคำ!']] },
  17: { start: [['villager', 'คนที่ฟื้นกลับมาแข็งแรงดี... แต่ต้องกินเนื้อดิบๆ ทุกวัน'], [ZF, 'ขนลุกเลยเว้ย!'], [LB, 'น้ำบ่อไม่ได้รักษา... มันเปลี่ยนคนให้เป็นอย่างอื่น']],
        win: [[GY, 'นักบวชพวกนี้คือคนแจกน้ำ ต้องหยุดพวกมันก่อน'], [LB, 'ใช่ ตัดทางแจกน้ำ ก่อนจะมีคนดื่มเพิ่ม']] },
  18: { start: [[ZF, 'ลูกธนูอีกแล้ว! พวกมันยิงไม่หยุดเลย!'], [GY, 'เอาโล่ขึ้น ค่อยๆ ดันเข้าไป'], [LB, 'อดทนอีกนิด ชาวบ้านรออยู่ข้างหลังพวกมัน']],
        win: [[ZF, 'พี่ใหญ่ ทำไมพี่ไม่เคยถอยเลย?'], [LB, 'ถ้าข้าถอย ใครจะยืนข้างหน้าชาวบ้านเล่า']] },
  19: { start: [[GY, 'แม่ทัพผ้าเหลืองนำทัพมาเอง เตียวโป้คงอยู่ไม่ไกล'], [ZF, 'ดี! ข้ารอศึกใหญ่มานานแล้ว'], [LB, 'ล้มแม่ทัพมันให้ได้ ขวัญทหารมันจะแตก']],
        win: [[GY, 'ได้ข่าวว่าเตียวโป้ถือดาบใหญ่ ฟันม้าขาดทีเดียว'], [ZF, 'งั้นข้าจะแทงก่อนมันได้ฟัน!'], [LB, 'พรุ่งนี้เราจะไปด้วยกันทั้งสามคน']] },
  20: { start: [['zhangbao', 'ข้าคือเตียวโป้ แม่ทัพปฐพี! ดาบของข้าจะผ่าพวกเจ้าเป็นสองท่อน!'], [GY, 'ดาบใหญ่แต่ใจเล็ก ลองดูสักตั้ง'], [ZF, 'พี่รอง ทิ้งให้ข้าบ้าง!']],
        win: [[LB, 'เตียวโป้ล้มแล้ว! เหลือเตียวก๊กคนเดียว'], [GY, 'แต่ศพทหารเราที่ล้มวันนี้... ต้องฝังให้ดี อย่าให้ใครเอาไป']] },
  21: { start: [['villager', 'คนในหมู่บ้านที่ฟื้นมา... เริ่มกลายเป็นซอมบี้ทั้งหมดแล้ว!'], [LB, 'พวกเขาเป็นชาวบ้าน... แต่ตอนนี้ไม่เหลือใจคนแล้ว'], [ZF, 'พี่ใหญ่ ข้าจะทำให้มันจบเร็วๆ ไม่ให้ทรมาน']],
        win: [[LB, 'ข้าขอโทษ... ที่มาช่วยพวกท่านไม่ทัน'], [GY, 'พี่ใหญ่ เราช่วยคนที่ยังรอดได้ เดินต่อเถอะ']] },
  22: { start: [[GY, 'ซอมบี้ตัวใหญ่ข้างหน้า ระวังตอนมันพุ่ง'], [ZF, 'มาเลย! ข้าไม่กลัวผีหรอก!'], [LB, 'ตั้งแถวให้แน่น อย่าให้ใครแยก']],
        win: [[ZF, 'พี่รอง... ข้าว่าข้ากลัวผีนิดหน่อยนะ'], [GY, 'ฮึ ความกลัวทำให้คนรอบคอบ ไม่ใช่เรื่องน่าอาย']] },
  23: { start: [[LB, 'หมูป่ากับหมาป่าติดเชื้อออกมาจากป่าเต็มเลย'], [GY, 'ล้อมไว้ตรงทางแคบ อย่าให้มันหลุดเข้าหมู่บ้าน']],
        win: [[ZF, 'คืนนี้ข้าอยากกินหมูย่าง... แต่หมูพวกนี้กินไม่ได้แล้ว'], [LB, 'ฮ่าๆ กลับป้อมซากุระเมื่อไหร่ ข้าเลี้ยงเจ้าเอง']] },
  24: { start: [[GY, 'พลธนูผ้าเหลืองยิงคุ้มกันพวกซอมบี้ มันใช้คนตายเป็นโล่!'], [LB, 'ใจร้ายนัก... บุกเข้าไปจัดการพลธนูก่อน!'], [ZF, 'ข้าไปก่อนเลย!']],
        win: [[LB, 'เตียวก๊กใช้ทั้งคนเป็นและคนตายเป็นเครื่องมือ'], [GY, 'คนที่ไม่เห็นค่าชีวิต ฟ้าไม่ให้ชนะหรอก']] },
  25: { start: [[ZF, 'ซอมบี้มากขึ้นทุกวัน! มันมาจากไหนกันนักหนา'], [GY, 'จากคนที่ดื่มน้ำบ่อทั้งแคว้น'], [LB, 'งั้นต้องรีบไปถึงเตียวก๊กให้เร็วที่สุด']],
        win: [[GY, 'ทหารเราเหนื่อยแล้ว แต่ไม่มีใครถอย'], [LB, 'เพราะทุกคนรู้ว่ากำลังสู้เพื่ออะไร'], [ZF, 'เพื่อเหล้ามื้อฉลองไงพี่!']] },
  26: { start: [[GY, 'เผาคลังเสบียงโจรซะ ตัดกำลังมัน'], [ZF, 'ข้าถือคบไฟเอง! ไฟลุกพรึ่บๆ'], [LB, 'ระวังอย่าให้ไฟลามไปถึงบ้านชาวบ้าน']],
        win: [[ZF, 'ไฟไหม้หมดแล้ว! ฮ่าๆ พวกมันอดแน่'], [GY, 'ไม่มีเสบียง ทัพมันจะแตกในไม่กี่วัน']] },
  27: { start: [[LB, 'กองทัพผ้าเหลืองรวมพลทั้งหมดมาขวางเรา'], [GY, 'นี่คือกำแพงสุดท้ายก่อนถึงกองบัญชาการ'], [ZF, 'ยิ่งเยอะยิ่งสนุก!']],
        win: [[LB, 'อีกนิดเดียว... แผ่นดินนี้จะสงบ'], [GY, 'พี่ใหญ่ ไม่ว่าศึกหน้าจะเป็นอย่างไร ข้าจะอยู่ข้างท่าน']] },
  28: { start: [[ZF, 'ได้กลิ่นศพทั่วทุ่งเลย... บ่อน้ำต้องอยู่ใกล้แล้ว'], [GY, 'เห็นแสงเขียวที่ขอบฟ้านั่นไหม'], [LB, 'นั่นแหละที่มาของทุกอย่าง ตามแสงไป!']],
        win: [[LB, 'แสงเขียวมาจากในกองบัญชาการเตียวก๊ก'], [ZF, 'งั้นพรุ่งนี้พังประตูมันเลย!']] },
  29: { start: [[LB, 'ประตูกองบัญชาการ! เตียวก๊กอยู่ข้างในนี้'], [GY, 'ทหารที่เก่งที่สุดของมันเฝ้าประตูอยู่'], [ZF, 'พังประตูนี้ให้ได้ แล้วเตียวก๊กจะหนีไปไหน!']],
        win: [[GY, 'ประตูแตกแล้ว... พี่ใหญ่ พร้อมหรือยัง'], [LB, 'พร้อม เพื่อทุกคนที่รอเราอยู่'], [ZF, 'สามพี่น้องสวนท้อ ไปด้วยกัน!']] },
  30: { start: [['zhangjiao', 'ฟ้าเหลืองจะมาแทนฟ้าเก่า! พวกเจ้าจะได้เห็นพลังแห่งเต๋า!'], [LB, 'ฟ้าไม่เคยต้องการให้คนตายลุกขึ้นมากินคน!'], [GY, 'วันนี้ทุกอย่างจะจบที่นี่']],
        win: [[ZF, 'ชนะแล้ว! เราชนะแล้วพี่ใหญ่!'], [LB, 'ใช่... แต่ศึกนี้เราเสียอะไรไปมากเหลือเกิน']] },
};
// STORY SCENES after a won stage (scenes/ch1talk.js, user 2026-10-25: "เมื่อชนะทำบทสนทนาเนื้อเรื่องต่อ ป้าแก่ npc จะมาคุยด้วย แล้วคนใน
// หมู่บ้านจะเข้ามาช่วยกันอาสาออกรบ ... เมื่อชนะด่าน 3 ลุงก็จะมาคุยเรื่องน้ำในบ่อ"). A scene plays once, right after the results
// screen of the first win of that stage (profile.ch1.pendingTalk). bg, left / right cast, lines [who, text, fx?];
// pick: true = the Peach Blossom choice at the end; next: 'stage2' = straight into stage 2 (forced play after Sakura).
const CH1_SCENES_30 = {
  1: { bg: 'bg/sakura_fort', left: ['you', 'chief'], right: ['liubei', 'guanyu', 'zhangfei'], next: 'stage2', lines: [
    ['liubei', 'ป้อมซากุระกลับมาเป็นของเราแล้ว! ต่อจากนี้ที่นี่คือฐานทัพของเรา', 'jump'],
    ['zhangfei', 'ฮ่าๆ! โจรพวกนั้นวิ่งหนีหางจุกตูดเลย!'],
    ['chief', 'ขอบคุณท่านทั้งหลาย! แต่... หมู่บ้านดอกท้อข้างๆ ยังถูกพวกผ้าเหลืองยึดอยู่ ชาวบ้านถูกจับไปหมด', 'shake'],
    ['guanyu', 'ปล่อยไว้ไม่ได้ พวกมันจะใช้หมู่บ้านนั้นเป็นค่ายตีกลับมาที่ป้อม'],
    ['liubei', 'ท่าน{name} พักแค่ประเดี๋ยว แล้วเราไปช่วยหมู่บ้านดอกท้อกันทันที!'],
  ] },
  2: { bg: 'bg/old_well_village', left: ['you', 'liubei'], right: ['aunt', 'miko', 'rosethief'], pick: true, lines: [
    ['aunt', 'โอ้... ท่านแม่ทัพ! ขอบคุณที่ช่วยพวกเราออกมา ข้าเป็นหัวหน้าหมู่บ้านดอกท้อ', 'jump'],
    ['aunt', 'พวกผ้าเหลืองจับคนหนุ่มสาวไปเป็นแรงงาน ยึดข้าวยึดของจนหมด... ถ้าไม่มีพวกท่าน พวกเราคงไม่รอด'],
    ['liubei', 'ไม่ต้องห่วงแล้วป้า เราจะไล่พวกมันออกไปจากแคว้นนี้ให้หมด'],
    ['miko', 'ข้ามิโกะ ผู้เฝ้าศาลเจ้าดอกท้อ! ข้าขออาสาไปรบด้วย ง้าวของข้าจะกวาดพวกมันเอง!', 'jump'],
    ['rosethief', 'ข้านามิ! ขโมยของจากพวกผ้าเหลืองมาเยอะแล้ว ให้ข้าไปช่วยด้วยเถอะ จะได้แก้แค้นให้หมู่บ้าน!'],
    ['aunt', 'สองคนนี้เป็นความหวังของหมู่บ้าน แต่ต้องมีคนช่วยป้าดูแลหมู่บ้านด้วย... ท่าน{name} เลือกพาไปได้หนึ่งคนก่อน'],
  ] },
  // recruit: true (user 2026-10-25: "ผ่านด่านที่ 3 หมู่บ้าน old well ให้สุ่มขุนพลระดับ c มาให้ผู้เล่น 2 ตัว ... มาหามาพูดคุยขอเข้าร่วมรบ"):
  // 'r1' / 'r2' = two random Class C generals with art (CH1_RECRUIT_POOL, ch1Recruits), {r1n} / {r2n} their names; they join at the end.
  3: { bg: 'bg/old_well_village', left: ['you', 'liubei'], right: ['chief', 'r1', 'r2'], recruit: true, lines: [
    ['chief', 'ท่านแม่ทัพ... มีเรื่องที่ข้าต้องเล่า เรื่องบ่อน้ำเก่ากลางหมู่บ้านของเรา', 'shake'],
    ['chief', 'สงครามครั้งนี้มีคนตายเยอะมาก ศพกองอยู่ทั่วหมู่บ้าน ไม่มีใครฝังทัน...'],
    ['chief', 'แล้วพวกผ้าเหลืองที่หิวโซ... มันก็มากินศพพวกนั้น ข้าเห็นกับตา'],
    ['liubei', 'อะไรนะ!? พวกมันกินคนตายงั้นรึ!', 'shake'],
    ['chief', 'แล้วเตียวก๊ก หัวหน้าของพวกมัน ก็มาตักน้ำจากบ่อเก่าไป บอกว่าเป็นน้ำศักดิ์สิทธิ์ เอาไปรักษาคนป่วย'],
    ['chief', 'แปลกนัก... บางคนที่ตายไปแล้ว กลับฟื้นขึ้นมาได้ แต่ตาของพวกเขาว่างเปล่า...'],
    ['liubei', 'น้ำที่ทำให้คนตายฟื้น... ไม่ใช่เรื่องดีแน่'],
    ['liubei', 'เราต้องตามหาความจริงเรื่องบ่อน้ำนี้ และหยุดเตียวก๊กให้ได้!'],
    ['r1', 'ท่าน{name}! ข้าคือ{r1n} ได้ยินกิตติศัพท์ของท่านที่ป้อมซากุระกับหมู่บ้านดอกท้อ จึงรีบมาหา', 'jump'],
    ['r2', 'ข้า{r2n}ก็เช่นกัน! พวกผ้าเหลืองเผาบ้านเกิดของข้า ข้าอยากล้างแค้นให้ทุกคน'],
    ['r1', 'เรื่องบ่อน้ำเก่าที่ทำให้คนตายฟื้น... ข้าเองก็ได้ยินมา มันอันตรายเกินกว่าจะปล่อยไว้'],
    ['r2', 'ได้โปรดให้พวกข้าทั้งสองเข้าร่วมกองทัพของท่าน ร่วมรบปราบเตียวก๊กด้วยเถิด!', 'jump'],
    ['liubei', 'ยิ่งมีสหายมาก ยิ่งมีกำลัง! ยินดีต้อนรับทั้งสองท่านสู่กองทัพของเรา'],
  ] },
  10: { bg: 'bg/old_well_village', left: ['you', 'liubei'], right: ['zhangliang'], lines: [
    ['zhangliang', 'ฮึ่ม... พวกเจ้าเก่งกว่าที่คิด แต่พี่ข้าเตียวโป้ไม่ปล่อยพวกเจ้าแน่!'],
    ['zhangliang', 'น้ำในบ่อโบราณจะทำให้กองทัพผ้าเหลืองไม่มีวันตาย ฮ่าๆๆ!'],
    ['liubei', 'ไม่มีวันตาย... ต้องรีบตามไปก่อนจะสายเกินไป'],
  ] },
  11: { bg: 'bg/old_well_village', left: ['you', 'liubei'], right: ['chief'], lines: [
    ['chief', 'ท่านแม่ทัพ ระวังด้วย! พวกโจรที่กินศพเริ่มมีก้อนเขียวม่วงงอกตามตัว มันไม่รู้สึกเจ็บแล้ว!', 'shake'],
    ['chief', 'สัตว์ในป่าที่กินซากศพก็เป็นด้วย ทั้งหมาป่า หมูป่า...'],
    ['liubei', 'โรคระบาดจากศพ... ทุกคนเตรียมใจไว้ ศึกต่อจากนี้จะหนักขึ้น'],
  ] },
  20: { bg: 'bg/sakura_fort', left: ['you', 'liubei'], right: ['aunt'], lines: [
    ['liubei', 'เตียวโป้พ่ายแล้ว! แต่สหายของเราบาดเจ็บหนักจากศึกครั้งนี้'],
    ['aunt', 'ให้นางพักที่ป้อมซากุระเถิด ป้าจะดูแลเอง หายดีแล้วนางจะอยู่ในกองทัพของท่าน'],
    ['aunt', 'ส่วนอีกคนก็อยากไปช่วยท่านเหลือเกิน ให้นางไปแทนนะ'],
  ] },
  // after-win scenes for the stages between the bosses (user 2026-10-25, more story with Liu Bei / Guan Yu / Zhang Fei)
  4: { bg: 'bg/sakura_fort', left: ['you', 'liubei'], right: ['guanyu', 'zhangfei'], lines: [
    ['zhangfei', 'พี่ใหญ่! ท่าน{name}! วันนี้ข้าล้มโจรไปตั้งสิบคน!', 'jump'],
    ['guanyu', 'สิบคนนั่นนับตัวที่ล้มเองเพราะสะดุดด้วยรึ'],
    ['zhangfei', 'พี่รอง! อย่าแฉข้าต่อหน้าคนอื่นสิ!', 'shake'],
    ['liubei', 'ฮ่าๆ พอแล้วทั้งสอง ท่าน{name} อย่าถือสาเลยนะ พี่น้องข้าก็เป็นแบบนี้แหละ'],
    ['liubei', 'ตั้งแต่สาบานกันที่สวนท้อ เราสามคนไม่เคยแยกจากกันเลย'],
  ] },
  5: { bg: 'bg/old_well_village', left: ['you', 'liubei'], right: ['aunt', 'zhangfei'], lines: [
    ['aunt', 'ข้าวสารที่ท่านเอากลับมา ชาวบ้านจะได้กินอิ่มสักมื้อแล้ว', 'jump'],
    ['zhangfei', 'ป้า มีเหล้าเหลือสักไหไหม ข้าคอแห้ง'],
    ['aunt', 'ฮ่าๆ ป้าซ่อนไว้ไหหนึ่ง เก็บไว้ฉลองตอนชนะนะเจ้าหนุ่ม'],
    ['liubei', 'ป้า เราไม่ได้มาเพื่อรับของตอบแทน แค่ทุกคนปลอดภัยก็พอ'],
  ] },
  6: { bg: 'bg/sakura_fort', left: ['you', 'liubei'], right: ['guanyu'], lines: [
    ['guanyu', 'พี่ใหญ่ อาวุธของโจรวันนี้เป็นเหล็กดี ไม่ใช่ของชาวนา'],
    ['liubei', 'มีขุนนางบางคนแอบส่งอาวุธให้พวกมันงั้นรึ'],
    ['guanyu', 'หรือไม่ เตียวก๊กก็มีเงินมากกว่าที่เราคิด'],
    ['liubei', 'ท่าน{name} ศึกนี้คงไม่ใช่แค่ไล่โจรธรรมดาแล้ว เราต้องระวังให้มากขึ้น'],
  ] },
  7: { bg: 'bg/sakura_fort', left: ['you', 'liubei'], right: ['zhangfei', 'guanyu'], lines: [
    ['zhangfei', 'โอ๊ย! แผลที่แขนเจ็บจริงๆ ด้วย', 'shake'],
    ['guanyu', 'บอกแล้วว่าอย่าวิ่งเข้าหายักษ์คนเดียว'],
    ['zhangfei', 'ก็มันจะไปทุบทหารเรานี่ ข้าจะยืนดูได้ไง!'],
    ['liubei', 'น้องสาม เจ้ากล้าหาญ แต่ถ้าเจ้าล้ม ใครจะปกป้องทหารเหล่านั้นต่อ'],
    ['zhangfei', '...ข้าเข้าใจแล้วพี่ใหญ่ คราวหน้าข้าจะรอพี่รองด้วย'],
  ] },
  8: { bg: 'bg/old_well_village', left: ['you', 'liubei'], right: ['chief', 'guanyu'], lines: [
    ['chief', 'นักบวชผ้าเหลืองเคยมาเทศน์ที่นี่ บอกว่าฟ้าเก่าตายแล้ว ฟ้าเหลืองจะมาแทน'],
    ['chief', 'ชาวบ้านที่ยากจนก็เชื่อ... เพราะขุนนางฮั่นเก็บภาษีจนไม่เหลือกิน'],
    ['guanyu', 'คนอดอยากย่อมหาที่พึ่ง ไม่ผิดที่พวกเขาเชื่อ'],
    ['liubei', 'ข้าเป็นเชื้อพระวงศ์ฮั่น... แต่ข้าก็เคยทอเสื่อขายเหมือนชาวบ้าน ข้าเข้าใจความทุกข์นั้นดี'],
    ['liubei', 'ข้าจะพิสูจน์ว่าไม่ต้องพึ่งฟ้าเหลือง คนก็อยู่ดีกินดีได้'],
  ] },
  9: { bg: 'bg/sakura_fort', left: ['you', 'liubei'], right: ['guanyu', 'zhangfei'], lines: [
    ['guanyu', 'คืนนี้ท้องฟ้าแจ่ม ทหารพักกันหมดแล้ว'],
    ['zhangfei', 'พี่รองไม่นอนเหรอ ข้าจะเฝ้าแทนให้'],
    ['guanyu', 'เจ้าเฝ้ายามทีไรก็หลับทุกที'],
    ['zhangfei', 'นั่นมันครั้งเดียว!', 'shake'],
    ['liubei', 'พรุ่งนี้เจอเตียวเหลียง ทุกคนนอนเถอะ ข้าจะเฝ้าเอง'],
    ['guanyu', '...พี่ใหญ่ก็ไม่ยอมนอนอีกตามเคย'],
  ] },
  12: { bg: 'bg/old_well_village', left: ['you', 'liubei'], right: ['zhangfei', 'guanyu'], lines: [
    ['zhangfei', 'พี่ใหญ่... โจรที่ข้าฟันวันนี้ มันยังเด็กอยู่เลย', 'shake'],
    ['zhangfei', 'ตาของมันไม่มีอะไรเหลือแล้ว เหมือนตุ๊กตา'],
    ['guanyu', 'เด็กคนนั้นคงหิวจนต้องกินศพ แล้วก็ติดโรค'],
    ['liubei', 'ความผิดไม่ได้อยู่ที่เด็กคนนั้น... แต่อยู่ที่คนที่ทำให้ทั้งแคว้นอดอยาก'],
    ['liubei', 'ท่าน{name} ข้าสัญญา เราจะหยุดเรื่องนี้ให้ได้'],
  ] },
  13: { bg: 'bg/sakura_fort', left: ['you', 'liubei'], right: ['guanyu'], lines: [
    ['guanyu', 'หมอในป้อมตรวจศพโจรติดเชื้อแล้ว ก้อนเขียวม่วงนั่นมีรากงอกเข้าไปในเนื้อ'],
    ['liubei', 'โรคแบบนี้ไม่เคยมีในตำราใด'],
    ['guanyu', 'ข้าคิดว่ามันไม่ใช่โรคธรรมชาติ พี่ใหญ่'],
    ['liubei', 'งั้นต้นตอต้องอยู่ที่คนชื่อเตียวก๊ก... และบ่อน้ำเก่านั่น'],
  ] },
  14: { bg: 'bg/sakura_fort', left: ['you', 'liubei'], right: ['zhangfei', 'guanyu'], lines: [
    ['zhangfei', 'พี่รอง! สอนข้าฟันโล่ขาดแบบนั้นบ้างสิ!', 'jump'],
    ['guanyu', 'ใช้แรงอย่างเดียวไม่พอ ต้องดูว่ารอยต่อของโล่อยู่ตรงไหน'],
    ['zhangfei', 'ดูทำไม แทงแรงๆ ก็ทะลุแล้ว!'],
    ['guanyu', '...สอนไปก็เท่านั้น'],
    ['liubei', 'ฮ่าๆ แต่ละคนก็มีทางของตัวเอง ท่าน{name} เองก็มีวิธีสู้ที่ข้าต้องเรียนรู้เหมือนกัน'],
  ] },
  15: { bg: 'bg/old_well_village', left: ['you', 'liubei'], right: ['chief', 'zhangfei'], lines: [
    ['chief', 'ท่านแม่ทัพ ข้าปิดบ่อน้ำเก่าไว้แล้ว แต่ทุกคืนยังได้ยินเสียงน้ำเดือดอยู่ข้างใต้', 'shake'],
    ['zhangfei', 'เอาหินถมให้เต็มเลยสิลุง!'],
    ['chief', 'ถมไปสามครั้งแล้ว... หินจมหายหมด'],
    ['liubei', 'บ่อนี้ไม่ใช่บ่อธรรมดาแน่... ตั้งยามเฝ้าไว้ทั้งวันทั้งคืน ห้ามใครเข้าใกล้'],
  ] },
  16: { bg: 'bg/sakura_fort', left: ['you', 'liubei'], right: ['guanyu', 'zhangfei'], lines: [
    ['liubei', 'ท่าน{name} เคยได้ยินเรื่องสวนท้อของเราไหม'],
    ['liubei', 'ตอนนั้นข้าเป็นแค่คนทอเสื่อ น้องรองเป็นคนหนีคดี น้องสามเป็นคนขายหมู'],
    ['zhangfei', 'แล้วข้าก็เลี้ยงเหล้าทั้งสวนเลย ฮ่าๆ!', 'jump'],
    ['guanyu', 'เราสาบานใต้ต้นท้อ ว่าจะร่วมแรงช่วยราษฎร ปกป้องแผ่นดิน'],
    ['liubei', 'ตอนนี้ท่าน{name} ก็เป็นเหมือนพี่น้องของเราอีกคนแล้ว'],
  ] },
  17: { bg: 'bg/old_well_village', left: ['you', 'liubei'], right: ['aunt', 'guanyu'], lines: [
    ['aunt', 'สามีป้าป่วยตาย... แล้วนักบวชผ้าเหลืองก็เอาน้ำบ่อมาให้ เขาฟื้นขึ้นมา', 'shake'],
    ['aunt', 'แต่ตอนนี้เขาไม่ยอมกินข้าว จะกินแต่เนื้อดิบ... ตาก็ไม่เหมือนเดิมแล้ว'],
    ['guanyu', 'ป้า... ท่านต้องทำใจ'],
    ['liubei', 'ข้าจะหาทางรักษาให้ได้ ถ้ามีทางใดในโลกนี้ ข้าจะหามันให้เจอ'],
  ] },
  18: { bg: 'bg/sakura_fort', left: ['you', 'liubei'], right: ['zhangfei'], lines: [
    ['zhangfei', 'พี่ใหญ่ ข้าคิดมาทั้งวัน... ทำไมพี่ไม่เคยกลัวเลย'],
    ['liubei', 'ใครว่าข้าไม่กลัว ข้ากลัวทุกครั้งที่ออกศึก'],
    ['liubei', 'แต่ข้ากลัวว่าจะเสียพวกเจ้ากับชาวบ้าน มากกว่ากลัวตัวเองตาย'],
    ['zhangfei', '...พี่ใหญ่ ข้าจะไม่ให้ใครแตะพี่ได้แม้แต่ปลายเล็บ!', 'jump'],
  ] },
  19: { bg: 'bg/sakura_fort', left: ['you', 'liubei'], right: ['guanyu', 'zhangfei'], lines: [
    ['guanyu', 'สายสืบรายงานว่าเตียวโป้ตั้งค่ายอยู่ที่ทุ่งข้างหน้า'],
    ['zhangfei', 'ทหารของมันเป็นหมื่น! แต่ข้าไม่กลัว!'],
    ['liubei', 'เราน้อยกว่า แต่เรามีกันและกัน มีท่าน{name} และมีชาวบ้านที่เชื่อในเรา'],
    ['guanyu', 'พรุ่งนี้ข้าจะขี่ม้านำหน้า เปิดทางให้ทุกคน'],
  ] },
  21: { bg: 'bg/old_well_village', left: ['you', 'liubei'], right: ['aunt', 'chief'], lines: [
    ['aunt', 'สามีป้า... เขาก็กลายเป็นซอมบี้ไปแล้ว', 'shake'],
    ['chief', 'ทั้งหมู่บ้านทางเหนือ ไม่เหลือใครที่เป็นคนอีกแล้ว'],
    ['liubei', '...ข้าขอโทษ ข้ามาช้าเกินไป'],
    ['aunt', 'ไม่ใช่ความผิดของท่าน ได้โปรดหยุดเตียวก๊ก อย่าให้ใครต้องเป็นแบบนี้อีก'],
  ] },
  22: { bg: 'bg/sakura_fort', left: ['you', 'liubei'], right: ['zhangfei', 'guanyu'], lines: [
    ['zhangfei', 'ข้าฝันร้ายทั้งคืน ซอมบี้เต็มป้อมเลย'],
    ['guanyu', 'ข้าก็ฝันเหมือนกัน'],
    ['zhangfei', 'จริงเหรอพี่รอง!? พี่รองก็กลัวด้วย!?', 'jump'],
    ['guanyu', 'ข้าฝันว่าเจ้ากินเหล้าหมดคลัง... นั่นน่ากลัวกว่า'],
    ['liubei', 'ฮ่าๆๆ อย่างน้อยเรายังหัวเราะได้ ท่าน{name} ขอบใจที่อยู่กับพวกเรา'],
  ] },
  23: { bg: 'bg/sakura_fort', left: ['you', 'liubei'], right: ['guanyu', 'zhangfei'], lines: [
    ['liubei', 'คืนนี้ข้าทำหมูย่างเลี้ยงตามสัญญา หมูจากฟาร์มที่ปลอดเชื้อนะ'],
    ['zhangfei', 'พี่ใหญ่จงเจริญ!', 'jump'],
    ['guanyu', 'ดื่มได้จอกเดียว พรุ่งนี้ยังมีศึก'],
    ['zhangfei', 'จอกเดียว... แบบไหใหญ่ได้ไหม'],
    ['liubei', 'ท่าน{name} มาร่วมโต๊ะกับพวกเราด้วยสิ คืนนี้เราพักกันสักคืน'],
  ] },
  24: { bg: 'bg/old_well_village', left: ['you', 'liubei'], right: ['chief', 'guanyu'], lines: [
    ['chief', 'นักบวชที่จับได้สารภาพแล้ว เตียวก๊กบอกว่าน้ำบ่อคือของขวัญจากสวรรค์'],
    ['chief', 'แต่เตียวก๊กเองไม่เคยดื่มน้ำนั้นเลยสักหยด'],
    ['guanyu', 'มันรู้ดีว่าน้ำนั่นคืออะไร แต่ยังเอามาให้คนอื่นดื่ม'],
    ['liubei', 'คนแบบนี้... ข้าให้อภัยไม่ได้', 'shake'],
  ] },
  25: { bg: 'bg/sakura_fort', left: ['you', 'liubei'], right: ['guanyu', 'zhangfei'], lines: [
    ['guanyu', 'ทหารใหม่มาสมัครเพิ่มอีกร้อยคน ล้วนเป็นชาวบ้านที่เราช่วยไว้'],
    ['zhangfei', 'ฮ่าๆ ทัพเราใหญ่ขึ้นทุกวัน!', 'jump'],
    ['liubei', 'พวกเขาไม่ได้มาเพราะเงิน... มาเพราะอยากปกป้องบ้านของตัวเอง'],
    ['liubei', 'ท่าน{name} ช่วยข้าฝึกพวกเขาด้วย ศึกสุดท้ายใกล้เข้ามาแล้ว'],
  ] },
  26: { bg: 'bg/sakura_fort', left: ['you', 'liubei'], right: ['zhangfei', 'guanyu'], lines: [
    ['zhangfei', 'หนวดข้าไหม้ไปครึ่งหนึ่ง!', 'shake'],
    ['guanyu', 'ก็เจ้าถือคบไฟวิ่งเข้าคลังเองนี่'],
    ['zhangfei', 'พี่รอง ห้ามหัวเราะนะ!'],
    ['guanyu', '...ข้าไม่ได้หัวเราะ'],
    ['liubei', 'น้องรอง ไหล่ของเจ้าสั่นอยู่นะ ฮ่าๆ'],
  ] },
  27: { bg: 'bg/sakura_fort', left: ['you', 'liubei'], right: ['guanyu'], lines: [
    ['guanyu', 'พี่ใหญ่ ถ้าศึกหน้าข้าไม่ได้กลับมา...'],
    ['liubei', 'อย่าพูดแบบนั้น! เราสาบานกันไว้แล้ว ตายวันเดียวกัน', 'shake'],
    ['guanyu', '...ใช่ ข้าขอโทษ งั้นเราต้องรอดไปด้วยกันทั้งหมด'],
    ['liubei', 'ทุกคน รวมทั้งท่าน{name} ต้องกลับมาให้ครบ'],
  ] },
  28: { bg: 'bg/old_well_village', left: ['you', 'liubei'], right: ['chief', 'zhangfei'], lines: [
    ['chief', 'บ่อน้ำในหมู่บ้านเรา... คืนนี้เรืองแสงเขียวเหมือนกับแสงที่ขอบฟ้า', 'shake'],
    ['zhangfei', 'มันเชื่อมถึงกันรึ!?'],
    ['chief', 'คนแก่ๆ เล่าว่า ใต้แคว้นนี้มีสายน้ำโบราณไหลถึงกันหมด'],
    ['liubei', 'ถ้าเป็นอย่างนั้น ต่อให้ล้มเตียวก๊กได้ ก็อาจยังไม่จบ...'],
  ] },
  29: { bg: 'bg/sakura_fort', left: ['you', 'liubei'], right: ['guanyu', 'zhangfei'], lines: [
    ['zhangfei', 'พรุ่งนี้แล้ว! ศึกกับเตียวก๊ก!', 'jump'],
    ['guanyu', 'ลับง้าวไว้แล้ว ทั้งคืน'],
    ['liubei', 'ท่าน{name} ตั้งแต่วันแรกที่ป้อมซากุระ จนถึงวันนี้... ขอบคุณที่สู้เคียงข้างเรา'],
    ['liubei', 'พรุ่งนี้ ไม่ว่าจะเกิดอะไรขึ้น เราสี่คนจะยืนด้วยกัน'],
    ['zhangfei', 'สี่พี่น้อง! ไปเลย!', 'jump'],
  ] },
  30: { bg: 'bg/old_well_village', left: ['you', 'liubei', 'guanyu'], right: ['chief', 'aunt'], lines: [
    ['liubei', 'เตียวก๊กพ่ายแล้ว! แคว้นกิจิ๋วปลอดภัยจากพวกผ้าเหลือง'],
    ['aunt', 'ทั้งสองคนกลับมาอย่างปลอดภัย ขอบคุณท่านมาก!'],
    ['chief', 'แต่บ่อน้ำเก่านั่น... ยังเรืองแสงสีเขียวอยู่ทุกคืน', 'shake'],
    ['guanyu', 'เรื่องนี้ยังไม่จบแน่'],
  ] },
};
// Class C generals (HeroID Class 'C') that have art in the game - the stage-3 recruits are drawn from these.
// ------------------------------------------------------------------ 30 -> 20 stages
export const CH1_COUNT = 20, CH1_BOSS_STAGES = [8, 14, 20];
/** new stage -> the old stages folded into it (old 10 / 20 / 30 bosses = new 8 / 14 / 20). */
export const CH1_FROM = { 1: [1], 2: [2], 3: [3], 4: [4, 5], 5: [6, 7], 6: [8], 7: [9], 8: [10], 9: [11, 12], 10: [13, 14], 11: [15, 16], 12: [17, 18],
  13: [19], 14: [20], 15: [21, 22], 16: [23, 24], 17: [25, 26], 18: [27, 28], 19: [29], 20: [30] };
const cat = (a, b) => (a || b ? (a || []).concat(b || []) : undefined);
export const CH1_TALK = {}, CH1_SCENES = {};
for (const n in CH1_FROM) {
  const olds = CH1_FROM[n], T = olds.map((o) => CH1_TALK_30[o]).filter(Boolean), S = olds.map((o) => CH1_SCENES_30[o]).filter(Boolean);
  if (T.length) CH1_TALK[n] = T.reduce((m, x) => ({ start: cat(m.start, x.start), win: cat(m.win, x.win) }), {});
  if (S.length) CH1_SCENES[n] = Object.assign({}, S[S.length - 1], S[0], {   // first scene's bg / flags, both casts, all lines in order
    left: [...new Set(S.flatMap((s) => s.left || []))], right: [...new Set(S.flatMap((s) => s.right || []))], lines: S.flatMap((s) => s.lines || []) });
}
// 2026-10-29 (user: "เอาตัวจาก bot ออกทั้งหมด ไม่ใช้", "เอาสัตว์จากซอมบี้ออกทั้งหมด"): no BOT Yellow Turbans and no zombie beasts (ytzb_*) -
// each new stage takes the pool / elites of the last old stage folded into it, beasts filtered out.
const noBeast = (l) => l.filter((id) => !id.startsWith('ytzb_'));
// + the 16 NEW foes (data/enemies_ytn.js, user 2026-10-29 "เอาทุกตัว"): archers from the start, the new infected from stage 9 (the plague),
// one new elite on some stages (YTN_EL: stage -> [fight-2 elites, fight-3 elites])
const YTN_POOL = (n) => (n <= 3 ? ['ytn_a3'] : n <= 8 ? ['ytn_a1', 'ytn_a2', 'ytn_a5'] : n <= 14 ? ['ytn_a4', 'ytn_z1', 'ytn_z3', 'ytn_z5'] : ['ytn_a1', 'ytn_z2', 'ytn_z4', 'ytn_z6']);
const YTN_EL = { 5: [[], ['ytn_e2']], 7: [['ytn_e1'], []], 8: [['ytn_e3'], []], 11: [[], ['ytn_e4']], 14: [['ytn_e5'], []], 17: [[], ['ytn_e1']], 19: [['ytn_e3'], ['ytn_e2']], 20: [['ytn_e5'], []] };
const ROWS = Object.keys(CH1_FROM).map((k) => {
  const n = +k, olds = CH1_FROM[n], r = ROWS_30[olds[olds.length - 1] - 1], E = YTN_EL[n] || [[], []];
  return [n, noBeast(r[1]).concat(YTN_POOL(n)), r[2], r[3], noBeast(r[4]).concat(E[0]), noBeast(r[5]).concat(E[1]), r[6], r[7]];
});
export const CH1_RECRUIT_POOL = ['guanhai', 'dengmao', 'heyi', 'gongsunyuan', 'mengyou'];
/** The two stage-3 recruits of this adventurer (rolled once, saved in profile.ch1.recruits; owned generals are skipped while possible). */
export function ch1Recruits(p) {
  const c = ch1Of(p);
  if (Array.isArray(c.recruits) && c.recruits.length === 2) return c.recruits;
  const own = new Set((p && p.unlockedHeroes) || []);
  const pool = CH1_RECRUIT_POOL.filter((id) => !own.has(id)), rest = CH1_RECRUIT_POOL.filter((id) => own.has(id));
  const pick = [];
  for (const list of [pool, rest]) { const l = list.slice(); while (pick.length < 2 && l.length) pick.push(l.splice(Math.floor(Math.random() * l.length), 1)[0]); }
  c.recruits = pick;
  return pick;
}
export const TALK_NAME = { chief: 'ลุงหัวหน้าหมู่บ้าน', aunt: 'ป้าหัวหน้าหมู่บ้าน', villager: 'ชาวบ้าน', miko: 'มิโกะ', rosethief: 'นามิ',
  liubei: 'เล่าปี่', guanyu: 'กวนอู', zhangfei: 'เตียวหุย', zhangliang: 'เตียวเหลียง', zhangbao: 'เตียวโป้', zhangjiao: 'เตียวก๊ก' };

/** Spread `n` foes of one wave over the pool (round robin from a moving start, so waves differ). */
function wave(pool, n, k) {
  const w = {};
  for (let i = 0; i < n; i++) { const id = pool[(i + k) % pool.length]; w[id] = (w[id] || 0) + 1; }
  return w;
}
function build([no, pool, per, waves, el2, el3, power, boss]) {
  let k = 0;
  const stages = X.map((x, f) => {
    const n = waves[f], ws = [];
    for (let i = 0; i < n; i++) ws.push(wave(pool, per + (i === n - 1 && f < 2 ? 1 : 0), k++));
    const els = f === 1 ? el2 : f === 2 ? el3 : [];
    if (els.length) { const last = boss && f === 2 ? ws[0] : ws[ws.length - 1]; for (const id of els) last[id] = (last[id] || 0) + 1; }
    const st = { x, waves: ws };
    if (boss && f === 2) st.boss = boss;
    return st;
  });
  const L = { title: `Chapter 1 · Stage ${no}`, th: `บทที่ 1 · ด่าน ${no}`, heading: 'Across the grassland', strip: STRIP, ground: [0.20, 0.93],
    stages, power, ch1: no, talk: CH1_TALK[no] || null };
  if (boss) L.duel = { after: 1, pool: CH1_DUEL_POOL };   // after fight 2 of a boss stage, a random general (march_duel.js)
  L.ytDrops = true;   // the Yellow Turban drops -> the profile's bag (game/qilin_hunt.js HUNTS.yt, march.js marchRoomSetup)
  if (no === 1) L.tutorial = true;   // stage 1 = the first battle with Liu Bei: how to play (march.js tutorial tips)
  return L;
}
export const CH1_LEVELS = {};
for (const r of ROWS) CH1_LEVELS['ch1_' + String(r[0]).padStart(2, '0')] = build(r);
export const ch1Level = (no) => 'ch1_' + String(no).padStart(2, '0');

// ------------------------------------------------------------------ progress (profile.ch1)
export function ch1Of(p) {
  if (!p) return { cleared: 0, pick: null, joined: [] };
  if (!p.ch1 || typeof p.ch1 !== 'object') p.ch1 = { cleared: 0, pick: null, joined: [], v20: true };
  if (!Array.isArray(p.ch1.joined)) p.ch1.joined = [];
  if (!p.ch1.v20) {   // a save from the 30-stage chapter: its progress in the 20 stages (the last new stage whose old stages are all won)
    const old = p.ch1.cleared || 0; let n = 0;
    for (const k in CH1_FROM) if (Math.max(...CH1_FROM[k]) <= old) n = Math.max(n, +k);
    p.ch1.cleared = n; p.ch1.v20 = true; if (p.ch1.pendingTalk) p.ch1.pendingTalk = null;
  }
  return p.ch1;
}
/** Stage `no` of chapter 1 is open: the first one always, the next one after the one before is won. ?ch1=all opens every stage. */
export function ch1Open(p, no, params) {
  if (params && params.ch1 === 'all') return true;
  return no <= ch1Of(p).cleared + 1;
}
/** The two Peach Blossom girls (data/heroes.js STORY_HEROES): the one picked at stage 2 fights as a guest in stages 3-8 and joins the
 *  army after stage 8 (boss 1 Zhang Liang); the other one helps in stages 9-14 and joins after stage 14 (boss 2 Zhang Bao)
 *  (user 2026-10-29: "ให้เอาชนะด่านแรกคือด่าน 8 แล้วได้มา 1 ตัว พอด่านต่อไปอีกตัวจะมาช่วย และได้ ตัวที่ 2 หลังชนะบอสด่าน 2 เตียวโป้"). */
export const PEACH_GIRLS = ['miko', 'rosethief'];
export const otherGirl = (id) => PEACH_GIRLS.find((g) => g !== id) || null;
export function ch1Guest(p, no) {
  const c = ch1Of(p);
  if (!c.pick || no < 3) return null;
  const g = no <= CH1_BOSS_STAGES[0] ? c.pick : no <= CH1_BOSS_STAGES[1] ? otherGirl(c.pick) : null;
  return g && !c.joined.includes(g) ? g : null;
}
/** Guests of a stage: Liu Bei, Guan Yu and Zhang Fei lead the first two stages, then the Peach Blossom girl. */
export function ch1Guests(p, no) {
  // the three brothers help ONLY the first time (user 2026-10-29: "เล่าปี่กวนอูเตียวหุย จะช่วยรบในครั้งแรก หลังจากนั้นเข้าไปสู้ด่านเดิมๆจะไม่มีมาช่วยอีกแล้ว")
  const out = no <= 2 && no > ch1Of(p).cleared ? ['liubei', 'guanyu', 'zhangfei'] : [];
  const g = ch1Guest(p, no);
  if (g) out.push(g);
  return out;
}
