// CHAPTER 2 - "The Magistrate of Anxi" (user 2026-11-01: "ในแค้วนที่ 2 ให้เอาระบบหมู่บ้านอะไรออกก่อน ทำระบบเนื้อเรื่องที่ต้อง ร่วมสู้กับเล่าปี่
// เพราะยังมีโจรผ้าเหลืองเก่าแอบอยู่ในเมืองนี้ ทำให้มีด่านประมาณ 20 ด่านแบบเดิม โดยในเมืองหลักของเนื้อเรื่องนี้คือ หมู่บ้าน เหมือง ค่ายโจรตรงกลางเป็น
// จุดสุดท้าย", "เล่าปี่จะให้ กวนอูและเตียวหุยช่วยสู้กับเราทุกๆด่าน จนกว่าจะจบ 20 ด่าน ความยากต้องยากกว่า 1-20 ด่านแรก ... เล่าปี่ได้แต่งตั้ง
// เป็นเจ้าเมืองแล้ว แต่ต้องกำจัดโจรผ้าเหลืองให้หมดจริงๆก่อน และกำลังเชื้อซอมบี้ด้วย").
// 20 stages of the Zhongshan region (game/regions.js zs1..zs20) as march levels ch2_01..ch2_20, built like Chapter 1 (game/chapter1.js):
//   1-7   the villages: the living Yellow Turbans (+ a few skeletons)  boss 7  Zhang Jiao + Zhang Bao + Zhang Liang, risen from the dead
//   8-14  the iron mine: living and skeletons mixed                    boss 14 Zhou Cang (+ the three brothers)
//   15-20 the central bandit camp: mostly skeletons                    boss 20 Xu Huang (+ everyone)
// (user 2026-11-01: "ด่านแรกๆยังเจอบอทที่เป็นคน หลังๆเจอแต่พวกโครงกระดูกหลักๆ แต่ผสมกันได้"; bosses data/enemies_zs2.js ZS2_BOSSES)
// Harder than Chapter 1: power starts above its last stage, more foes per wave, elites from stage 2. Guan Yu and Zhang Fei fight as guests
// in every stage until stage 20 is won (ch2Guests). Progress: profile.ch2 = { cleared, pendingTalk }; opens after Chapter 1 (ch2Unlocked).
// Win / scenes: game/chapter1_events.js (ch1Win -> ch2Progress), scenes/ch1talk.js plays CH2_SCENES (params.scene).
import { CH1_FOE, ch1Of, TALK_NAME } from './chapter1.js';
import { CH1_DUEL_POOL } from '../data/enemies_ch1.js';

export const CH2_COUNT = 20, CH2_BOSS_STAGES = [7, 14, 20];
const ZB = ['ch1_zhangjiao', 'ch1_zhangbao', 'ch1_zhangliang'];
// the first id is the main boss (L.bossFirst), every other one runs in to help (L.bossHelp 1, march.js spawnHelper, at L.helperHp)
const BOSS = { 7: ZB, 14: ['ch2_zhoucang'].concat(ZB), 20: ['ch2_xuhuang', 'ch2_zhoucang'].concat(ZB) };
const X = [[0.0, 0.205], [0.40, 0.60], [0.80, 1.0]];

// regulars per arc (repeated = more often) and the elites that join fight 2 / fight 3
const VIL = ['zs2_1', 'zs2_1', 'zs2_4', 'zs2_6', 'zs2_7', 'zs2_5', 'zs2_8', 'zs2_25', 'zs2_4'];       // living Yellow Turbans, a skeleton or two
const MINE = ['zs2_2', 'zs2_2', 'zs2_8', 'zs2_31', 'zs2_31', 'zs2_15', 'zs2_28', 'zs2_25', 'zs2_1'];  // half and half
const CAMP = ['zs2_25', 'zs2_26', 'zs2_27', 'zs2_30', 'zs2_29', 'zs2_32', 'zs2_15', 'zs2_28', 'zs2_7']; // the dead army (one living guard)
const ALL = VIL.slice(4).concat(MINE, CAMP, CAMP);
const HE = ['ytn_e1', 'ytn_e5', 'ytn_e2'];   // living Yellow Turban elites (data/enemies_ytn.js) for the village arc
// no, pool, foes per wave, waves per fight, elites fight 2, elites fight 3, power  (Chapter 1's last stage: 7 per wave, power 2.7)
const ROWS = [
  [1, VIL.slice(0, 5), 7, [3, 3, 3], [], [HE[0]], 2.8],
  [2, VIL.slice(0, 7), 7, [3, 4, 3], [HE[1]], [HE[0]], 2.9],
  [3, VIL, 7, [4, 4, 3], [HE[2]], [HE[1]], 3.0],
  [4, VIL, 7, [3, 3, 3], [HE[0]], [], 3.1],
  [5, VIL.concat(['zs2_15']), 7, [3, 3, 3], [HE[1]], [HE[2]], 3.2],
  [6, VIL.concat(['zs2_26']), 8, [3, 4, 3], [HE[2]], [HE[0], 'zs2_33'], 3.3],
  [7, VIL, 8, [3, 4, 2], [HE[0], HE[1]], [], 3.4],
  [8, MINE.slice(0, 6), 8, [3, 4, 3], [HE[0]], ['zs2_34'], 3.5],
  [9, MINE.slice(0, 7), 8, [3, 4, 3], ['zs2_34'], [HE[1]], 3.6],
  [10, MINE.concat(['zs2_29', 'zs2_30']), 8, [4, 4, 3], ['zs2_35'], ['zs2_34'], 3.7],
  [11, MINE, 9, [4, 4, 3], [HE[2]], ['zs2_34', 'zs2_33'], 3.8],
  [12, MINE.concat(['zs2_32']), 9, [4, 4, 4], ['zs2_34'], ['zs2_35', HE[0]], 3.9],
  [13, MINE.concat(['zs2_32', 'zs2_30']), 9, [4, 5, 4], ['zs2_34', 'zs2_33'], ['zs2_35', 'zs2_34'], 4.0],
  [14, MINE, 9, [4, 5, 2], ['zs2_34', 'zs2_35'], [], 4.1],
  [15, CAMP.slice(0, 6), 9, [4, 5, 4], ['zs2_33'], ['zs2_34', 'zs2_35'], 4.2],
  [16, CAMP.slice(0, 8), 10, [4, 5, 4], ['zs2_35', 'zs2_33'], ['zs2_34', 'zs2_35'], 4.35],
  [17, CAMP, 10, [5, 5, 4], ['zs2_34', 'zs2_33'], ['zs2_35', 'zs2_35'], 4.5],
  [18, CAMP.concat(['zs2_31', 'zs2_28']), 10, [5, 5, 5], ['zs2_35', 'zs2_33'], ['zs2_34', 'zs2_35', 'zs2_33'], 4.65],
  [19, ALL, 10, [5, 6, 5], ['zs2_34', 'zs2_35', 'zs2_33'], ['zs2_35', 'zs2_34', 'zs2_33'], 4.8],
  [20, ALL, 11, [5, 6, 3], ['zs2_34', 'zs2_35', 'zs2_33'], ['zs2_35'], 5.0],
];

// ------------------------------------------------------------------ the story
const LB = 'liubei', GY = 'guanyu', ZF = 'zhangfei';
Object.assign(TALK_NAME, { clerk: 'เสมียนอำเภอ', miner: 'คนงานเหมือง', zhoucang: 'จิวฉอง', xuhuang: 'ซิหลง' });
/** Lines in the battle: start = before fight 1, win = after the last fight (first clear only). */
export const CH2_TALK = {
  1: { start: [[GY, 'พี่ใหญ่ได้เป็นนายอำเภอแล้ว แต่ยังรับตราตำแหน่งไม่ได้จนกว่าแคว้นนี้จะสงบ'], [ZF, 'โจรผ้าเหลืองแอบมาซุ่มถึงประตูเมือง! ข้าจะทุบให้หมด!'], [GY, 'ท่าน{name} พี่ใหญ่ฝากพวกเรามาช่วยท่านทุกศึก ไปด้วยกัน!']],
       win: [[ZF, 'ฮ่า! วันแรกในเมืองใหม่ก็ได้ออกกำลังแล้ว!'], [GY, 'แต่โจรพวกนี้ไม่ใช่โจรธรรมดา... ใส่ชุดชาวบ้านมาด้วย']] },
  2: { start: [[GY, 'สะพานหินคือทางเดียวไปหมู่บ้านทางใต้ พวกมันตัดทางไว้'], [ZF, 'งั้นเราก็เปิดทางเอง!']],
       win: [[GY, 'บนตัวโจรมีป้ายไม้... เขียนว่า "ฟ้าเหลืองยังไม่ตาย"'], [ZF, 'เตียวก๊กตายไปแล้วนะ! ใครยังเชื่ออยู่อีก?']] },
  3: { start: [['villager', 'ท่านทหาร! คนขายของในตลาดครึ่งหนึ่งเป็นโจรปลอมตัว!'], [ZF, 'แล้วข้าจะรู้ได้ไงว่าใครเป็นใคร!?'], [GY, 'คนที่ชักมีดออกมานั่นแหละน้องสาม']],
       win: [[ZF, 'สาวเสิร์ฟชาก็เป็นสายลับ! ข้าเกือบดื่มชาของนางแล้ว!', 'shake'], [GY, 'ดีที่เจ้ายังไม่ดื่ม... ในกาน้ำมีผงสีเขียว']] },
  4: { start: [['villager', 'ศพที่ฝังไว้หลังศาลเจ้า... ลุกขึ้นมาเดินเมื่อคืนนี้!', 'shake'], [GY, 'ผงสีเขียวในกาน้ำ... กับศพที่ลุกขึ้นมา มันเกี่ยวกัน']],
       win: [[GY, 'ศพพวกนี้ไม่ได้ติดเชื้อเอง มีคนปลุกมันขึ้นมา'], [ZF, 'ใครกล้าเล่นกับคนตายแบบนี้!']] },
  5: { start: [[ZF, 'หอสังเกตการณ์ถูกยึด! ทหารยามหายไปหมด'], [GY, 'ยึดหอคืนให้ได้ จากบนหอจะเห็นทั้งแคว้น']],
       win: [[GY, 'จากบนหอ... ข้าเห็นควันเขียวลอยจากหมู่บ้านชาวประมงทางตะวันตก'], [ZF, 'งั้นไปที่นั่นเลย!']] },
  6: { start: [['villager', 'นาข้าวของเรา... มีคนเดินอยู่กลางนาทั้งคืน แต่ไม่มีเสียงหายใจ'], [GY, 'ระวังตัว ศัตรูอาจอยู่ใต้น้ำในนา']],
       win: [[ZF, 'ฮึ่ย! โคลนเต็มตัวเลย!'], [GY, 'รอยเท้าในนาเดินเป็นแถว... ไปทางหมู่บ้านชาวประมงทั้งหมด']] },
  7: { start: [['zhangjiao', 'ฮ่าๆๆ... ฟ้าเหลืองไม่มีวันตาย! น้ำบ่อเก่าพาพวกข้ากลับมาแล้ว!'], ['zhangbao', 'พี่ใหญ่ น้องสาม ครั้งนี้เราสู้พร้อมกันสามคน!'], [ZF, 'เตียวก๊ก!? ข้าเห็นกับตาว่ามันตายไปแล้ว!', 'shake'], [GY, 'ศพที่ลุกขึ้นมา... แม้แต่พวกมันก็ไม่รอด ท่าน{name} ตั้งแนว!']],
       win: [['zhangjiao', 'ฆ่าข้าได้อีกกี่ครั้ง... น้ำบ่อจากกิจิ๋วไหลอยู่ในแม่น้ำแล้ว...'], [GY, 'น้ำบ่อเก่าจากกิจิ๋ว!? ใครขนมันข้ามแคว้นมา!']] },
  8: { start: [[GY, 'คนงานเหมืองที่หนีออกมาบอกว่า โจรขังชาวบ้านไว้ทำงานในเหมือง'], [ZF, 'ใช้คนเป็นทาส!? ข้าโกรธแล้วนะ!']],
       win: [['miner', 'ขอบคุณท่าน... ในเหมืองยังมีคนติดอยู่อีกเป็นร้อย'], [GY, 'อดทนอีกนิด เราจะไปช่วยทุกคน']] },
  9: { start: [[ZF, 'ป่าริมน้ำนี่มืดจัง มีอะไรขยับอยู่ในเงาไม้'], [GY, 'โครงกระดูกถือหน้าไม้... พวกมันเฝ้าทางเสบียงเข้าเหมือง']],
       win: [[GY, 'เกวียนเสบียงพวกนี้บรรทุกไหน้ำ... ไหที่มีตราผ้าเหลือง'], [ZF, 'น้ำบ่อนั่นอีกแล้ว!']] },
  10: { start: [['villager', 'โรงย้อมของเราถูกยึด! พวกมันเอาน้ำเขียวเทลงถังย้อม'], [GY, 'ผ้าย้อมจากที่นี่ส่งไปทั่วแคว้น... มันจะกระจายเชื้อไปกับผ้า!']],
       win: [[ZF, 'ข้าคว่ำถังย้อมทิ้งหมดแล้ว!'], [GY, 'ดี แต่ตัวเราก็เปื้อนคราม... น้องสามตัวเขียวเป็นยักษ์แล้ว'], [ZF, 'พี่รอง!', 'shake']] },
  11: { start: [[GY, 'ทางขึ้นเหมืองแคบ ศัตรูขว้างหม้อไฟลงมาจากบนผา'], [ZF, 'วิ่งให้เร็วกว่าไฟก็พอ!']],
       win: [[GY, 'หม้อไฟพวกนี้ใช้ดินปืนจากเหมือง... จิวฉองกำลังสะสมอาวุธ'], [ZF, 'มันจะเอาไปบุกเมืองอันฮีของพี่ใหญ่!']] },
  12: { start: [['miner', 'ขุนพลจิวฉองล่ามพวกเราด้วยโซ่ ใครช้าก็ถูกตี...'], [ZF, 'ข้าจะเอาโซ่นั่นมัดมันเอง!']],
       win: [[GY, 'ปล่อยคนงานได้ครึ่งหนึ่งแล้ว ที่เหลืออยู่ในอุโมงค์ลึก'], [ZF, 'ลึกแค่ไหนข้าก็จะลงไป!']] },
  13: { start: [[GY, 'อุโมงค์นี้ถล่มเมื่อปีก่อน คนงานที่ตายในนั้น... ลุกขึ้นมาแล้ว'], [ZF, 'ผีถ่านหินตัวดำปี๋! ข้ามองไม่เห็นเลย!']],
       win: [[GY, 'เสียงโซ่ลากอยู่ข้างหน้า... มันรอเราอยู่'], [ZF, 'ดี ข้าก็รอมันมานานแล้ว!']] },
  14: { start: [['zhoucang', 'ข้าจิวฉอง ขุนพลผ้าเหลือง! เหมืองนี้เป็นของข้า ใครเข้ามาต้องเป็นทาสข้า!'], ['zhangjiao', 'จิวฉอง สามพี่น้องเตียวมาช่วยเจ้าแล้ว!'], [ZF, 'สามพี่น้องเตียวอีกแล้ว!? ฆ่าไม่ตายจริงๆ!', 'shake'], [GY, 'ง้าวของเจ้าหนักดี จิวฉอง... ลองรับง้าวของข้าดู']],
       win: [['zhoucang', 'อั่ก... ขุนพลขวานใหญ่ที่ค่ายกลาง... จะล้างแค้นให้ข้า...'], [GY, 'ขุนพลขวานใหญ่... ซิหลง ข้าเคยได้ยินชื่อ ค่ายของมันอยู่กลางแคว้น']] },
  15: { start: [[GY, 'ลานเตาเผาเป็นที่ทำไหน้ำให้พวกมัน ต้องทำลายให้หมด'], [ZF, 'ทุบไหคือสิ่งที่ข้าถนัดที่สุด!']],
       win: [[ZF, 'ไหแตกหมดแล้ว! แต่ทำไมไหบางใบมีขาเดินได้!?', 'shake'], [GY, 'แม้แต่ทหารที่ตายในศึกเก่าก็ลุกขึ้นมาเป็นโครงกระดูก... น้ำเขียวนั่นน่ากลัวจริงๆ']] },
  16: { start: [['villager', 'ธงเหลืองขึ้นเต็มนาขั้นบันได คนในหมู่บ้านหนีหมดแล้ว'], [GY, 'ซิหลงกำลังรวมทัพทั้งหมดไว้ที่ค่ายกลาง']],
       win: [[GY, 'ทัพโครงกระดูกยาวสุดลูกหูลูกตา... พวกมันสร้างทัพคนตาย'], [ZF, 'ทัพคนตายก็ตายซ้ำได้!']] },
  17: { start: [[ZF, 'ถนนสายเหนือ! ข้างหน้าคือค่ายใหญ่ของมัน'], [GY, 'ศัตรูทั้งเป็นและตายมาเต็มถนน ตั้งแนวให้ดี']],
       win: [[GY, 'พี่ใหญ่ส่งข่าวมา ทหารอำเภอพร้อมแล้ว จะตามมาช่วยปิดล้อม'], [ZF, 'พี่ใหญ่ไม่ต้องห่วง เราสี่คนเอาอยู่!']] },
  18: { start: [[GY, 'ริมแม่น้ำหน้าค่าย น้ำเป็นสีเขียวหมดแล้ว'], [ZF, 'กลิ่นเหม็นเหมือนบ่อเก่าที่กิจิ๋วเลย!']],
       win: [[GY, 'ท่อไม้จากค่ายปล่อยน้ำเขียวลงแม่น้ำ... นี่คือต้นตอของเชื้อในแคว้นนี้'], [ZF, 'ตัดท่อทิ้งแล้ว! ทีนี้ไปตัดหัวคนทำ!']] },
  19: { start: [[GY, 'ประตูค่าย อีลิตของซิหลงเฝ้าอยู่ทั้งหมด'], [ZF, 'ยิ่งเยอะยิ่งสนุก!'], [GY, 'ท่าน{name} ศึกนี้หนักที่สุดเท่าที่เราเคยเจอ อย่าประมาท']],
       win: [[ZF, 'ประตูพังแล้ว!'], [GY, 'ข้างในมีแท่นบูชา... และไหน้ำจากบ่อเก่าเรียงเป็นร้อย']] },
  20: { start: [['xuhuang', 'ข้าซิหลง... ขวานของข้าไม่เคยแพ้ใคร... หมอกเขียวบอกให้ข้าฆ่าพวกเจ้า...'], ['zhangjiao', 'ทุกคน! รวมพลังกันเป็นครั้งสุดท้าย!'], ['zhoucang', 'ข้ากลับมาแล้ว! ครั้งนี้ไม่แพ้อีก!'], [GY, 'ตาของซิหลงเป็นสีเขียว... มันถูกน้ำบ่อเก่าควบคุมอยู่'], [ZF, 'มากันหมดเลยรึ! ดี วันนี้ฟ้าเหลืองจบที่ทวนข้า!']],
       win: [['xuhuang', 'หมอกเขียว... จางไปแล้ว... ข้าทำอะไรลงไป...'], [GY, 'จบแล้ว แคว้นจงซานปลอดภัย'], [ZF, 'ไปบอกพี่ใหญ่! ได้เวลารับตราตำแหน่งแล้ว!', 'jump']] },
};
/** Story scenes after a first win (scenes/ch1talk.js, params.scene). Cast: you / the brothers / text-only townsfolk. */
export const CH2_SCENES = {
  1: { bg: 'bg/zs_county', left: ['you', 'liubei'], right: ['guanyu', 'zhangfei'], lines: [
    ['liubei', 'ท่าน{name} ราชสำนักแต่งตั้งข้าเป็นนายอำเภออันฮีแล้ว'],
    ['liubei', 'แต่ข้าจะรับตราตำแหน่งได้ ก็ต่อเมื่อแคว้นจงซานไม่มีโจรผ้าเหลืองเหลืออยู่แม้แต่คนเดียว'],
    ['liubei', 'ข้าต้องอยู่ดูแลเมืองและชาวบ้าน... น้องรอง น้องสาม พวกเจ้าไปกับท่าน{name} ทุกศึกจนกว่าแคว้นนี้จะสงบ'],
    ['guanyu', 'รับคำสั่งพี่ใหญ่'],
    ['zhangfei', 'ท่าน{name} คราวนี้ข้าจะอยู่ข้างท่านทุกด่านเลย!', 'jump'],
  ] },
  4: { bg: 'bg/zs_village', left: ['you', 'guanyu'], right: ['chief', 'zhangfei'], lines: [
    ['chief', 'ศพลุกจากหลุมแบบเดียวกับที่หมู่บ้านบ่อน้ำเก่าในกิจิ๋ว...', 'shake'],
    ['guanyu', 'เรานึกว่าเรื่องนี้จบไปพร้อมเตียวก๊กแล้ว'],
    ['zhangfei', 'บ่อน้ำเก่ายังเรืองแสงเขียวทุกคืน... ลุงเคยบอกไว้'],
    ['guanyu', 'ท่าน{name} เชื้อนี้ข้ามแคว้นมาแล้ว เราต้องหาให้เจอว่าใครเป็นคนพามา'],
  ] },
  7: { bg: 'bg/zs_river', left: ['you', 'guanyu', 'zhangfei'], right: ['liubei', 'chief'], lines: [
    ['liubei', 'ข้าได้ข่าวแล้ว... สามพี่น้องเตียวลุกจากหลุมมาอีก แต่ก็พ่ายไปแล้ว หมู่บ้านทางใต้ปลอดภัย'],
    ['guanyu', 'แต่มันบอกว่าน้ำบ่อเก่าจากกิจิ๋วไหลอยู่ในแม่น้ำของเรา'],
    ['liubei', 'ข้าจะสั่งทหารเฝ้าทุกบ่อทุกท่าน้ำ ห้ามชาวบ้านดื่มน้ำแม่น้ำจนกว่าจะรู้ความจริง'],
    ['chief', 'คนงานที่หนีจากเหมืองเหล็กมาถึงหมู่บ้าน... บอกว่าในเหมืองมีคนถูกล่ามโซ่อีกเป็นร้อย'],
    ['liubei', 'ท่าน{name} ฝากชีวิตคนเหล่านั้นไว้กับท่านด้วย'],
  ] },
  10: { bg: 'bg/zs_mine', left: ['you', 'liubei'], right: ['zhangfei', 'guanyu'], lines: [
    ['zhangfei', 'พี่ใหญ่! ดูสิ ข้าตัวเขียวทั้งตัวเลย!', 'shake'],
    ['liubei', 'น้องสาม... เจ้าติดเชื้อรึ!?', 'shake'],
    ['guanyu', 'ไม่ใช่พี่ใหญ่ เป็นแค่สีครามจากโรงย้อม ล้างสามวันแล้วยังไม่ออก'],
    ['liubei', '...ฮ่าๆๆ ข้าตกใจแทบแย่ ท่าน{name} ช่วยดูแลเจ้าสองคนนี้ให้ข้าด้วยนะ'],
  ] },
  14: { bg: 'bg/zs_mine', left: ['you', 'liubei'], right: ['guanyu', 'zhangfei'], lines: [
    ['liubei', 'คนงานเหมืองกลับบ้านครบทุกคนแล้ว ชาวบ้านเริ่มเชื่อใจนายอำเภอคนใหม่'],
    ['guanyu', 'จิวฉองพูดถึงขุนพลขวานใหญ่ที่ค่ายกลาง... ซิหลง'],
    ['liubei', 'ซิหลงเป็นขุนพลฝีมือดี ไม่เคยเข้ากับโจร... เขาคงถูกน้ำบ่อเก่าควบคุม'],
    ['zhangfei', 'ค่ายอยู่กลางแคว้นเลย! เราไปทุบได้เลยไหมพี่ใหญ่!', 'jump'],
    ['liubei', 'ยังก่อน ตัดเสบียงกับไหน้ำของพวกมันให้หมดก่อน แล้วค่อยตีค่าย'],
  ] },
  18: { bg: 'bg/zs_river', left: ['you', 'guanyu'], right: ['aunt', 'zhangfei'], lines: [
    ['aunt', 'ท่านทหาร... ลูกชายป้าดื่มน้ำแม่น้ำแล้วไม่ยอมตื่น', 'shake'],
    ['zhangfei', '...', 'shake'],
    ['guanyu', 'เราตัดท่อน้ำเขียวแล้ว ต่อจากนี้จะไม่มีใครต้องเป็นแบบลูกชายป้าอีก'],
    ['zhangfei', 'ป้า ข้าสัญญา พรุ่งนี้ข้าจะจบเรื่องนี้ให้ได้!'],
  ] },
  20: { bg: 'bg/zs_county', left: ['you', 'liubei', 'guanyu'], right: ['zhangfei', 'chief'], lines: [
    ['liubei', 'วันนี้ข้ารับตรานายอำเภออันฮีแล้ว... เพราะท่าน{name} กับน้องทั้งสอง'],
    ['chief', 'ชาวบ้านทั้งแคว้นมารอขอบคุณที่หน้าที่ว่าการเต็มไปหมดเลยขอรับ'],
    ['guanyu', 'ซิหลงได้สติแล้ว แต่น้ำบ่อเก่าที่ปลุกคนตายยังไม่ถูกปิด'],
    ['liubei', 'ข้ารู้ เรื่องนี้ยังไม่จบ แต่คืนนี้ ให้ชาวบ้านได้ฉลองก่อน'],
    ['zhangfei', 'ฉลอง! เหล้าเต็มไห! ไหที่ไม่มีน้ำเขียวนะ!', 'jump'],
  ] },
};

// ------------------------------------------------------------------ levels
function wave(pool, n, k) {
  const w = {};
  for (let i = 0; i < n; i++) { const id = pool[(i + k) % pool.length]; w[id] = (w[id] || 0) + 1; }
  return w;
}
function build([no, pool, per, waves, el2, el3, power]) {
  const boss = BOSS[no];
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
  const L = { title: `Chapter 2 · Stage ${no}`, th: `บทที่ 2 · ด่าน ${no}`, heading: 'Purge Zhongshan', strip: [], ground: [0.20, 0.93],
    stages, power, ch2: no, talk: CH2_TALK[no] || null,
    hpBoost: CH1_FOE.hp, foeDmg: CH1_FOE.dmg };   // the Chapter 1 foe scale; the power carries the extra difficulty
  if (boss) Object.assign(L, { duel: { after: 1, pool: CH1_DUEL_POOL }, bossFirst: true, bossHelp: 1, helperHp: 0.55 });   // all the other bosses run in, at about half HP
  L.ytDrops = true;
  return L;
}
export const CH2_LEVELS = {};
for (const r of ROWS) CH2_LEVELS[ch2Level(r[0])] = build(r);
export function ch2Level(no) { return 'ch2_' + String(no).padStart(2, '0'); }

// ------------------------------------------------------------------ progress (profile.ch2)
export function ch2Of(p) {
  if (!p) return { cleared: 0 };
  if (!p.ch2 || typeof p.ch2 !== 'object') p.ch2 = { cleared: 0 };
  return p.ch2;
}
/** Chapter 2 opens once Zhang Jiao (Chapter 1 stage 20) is beaten. */
export const ch2Unlocked = (p) => !!p && ch1Of(p).cleared >= 20;
export function ch2Open(p, no, params) {
  if (params && (params.ch2 === 'all' || params.ch1 === 'all')) return true;
  return ch2Unlocked(p) && no <= ch2Of(p).cleared + 1;
}
/** Guan Yu and Zhang Fei fight in every stage until the chapter is won (replays included). */
export function ch2Guests(p) { return ch2Of(p).cleared >= CH2_COUNT ? [] : ['guanyu', 'zhangfei']; }
/** The first win of stage `no`: progress, the next stage / the scene. -> {first, nextMsg} */
export function ch2Progress(p, no) {
  const c = ch2Of(p), first = no > (c.cleared || 0);
  if (first) c.cleared = no;
  if (first && CH2_SCENES[no]) c.pendingTalk = no;
  const nextMsg = !first ? null : no < CH2_COUNT ? `เปิดด่าน ${no + 1} แล้ว!` : 'แคว้นจงซานสงบแล้ว! เล่าปี่รับตำแหน่งนายอำเภออันฮี';
  return { first, nextMsg };
}
