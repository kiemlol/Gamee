// Thai for the hero descriptions (data/heroes.js HEROES.<id>.desc) that had none (2026-10-28, user: "Hero description (ไทย) แปลให้หมด"), part 2.
// Keys = the exact English text. Hero names stay in Latin script.
const DICT = {
  // xusheng (ชีเซ่ง)
  "Wu's fearless general who raised a false wall of a hundred li along the Yangtze overnight, so Cao Pi's great fleet turned back without a fight.":
    'ขุนพลผู้ไม่หวั่นเกรงสิ่งใดแห่งง่อ ผู้สร้างกำแพงลวงยาวร้อยลี้เลียบแม่น้ำแยงซีได้ในชั่วข้ามคืน จนกองเรือมหึมาของ Cao Pi ต้องถอยทัพกลับไปโดยไม่ได้รบสักครั้ง',

  // chengpu (เทียเภา)
  "The eldest of Wu's veterans, who served three generations of the Sun family and led the fire ships that burned Cao Cao's fleet at Red Cliffs.":
    'ทหารผ่านศึกผู้อาวุโสที่สุดแห่งง่อ ผู้รับใช้ตระกูล Sun มาถึงสามชั่วคน และนำเรือไฟเข้าเผากองเรือของ Cao Cao ที่เซ็กเพ็ก (ผาแดง)',

  // huanggai (อุยกาย)
  "The old Wu veteran who let Zhou Yu flog him so Cao Cao would trust his false surrender - then sailed the fire ships that burned Cao Cao's fleet at Red Cliffs.":
    'ขุนพลเฒ่าแห่งง่อผู้ยอมให้ Zhou Yu โบยตีตน เพื่อให้ Cao Cao หลงเชื่อการสวามิภักดิ์จอมปลอม แล้วนำเรือไฟแล่นเข้าเผากองเรือของ Cao Cao ที่เซ็กเพ็ก (ผาแดง)',

  // chenwu (ตันบู)
  "Wu's loyal captain from Lujiang who joined Sun Ce at eighteen, led the hand-picked elite guard, and fell fighting Zhang Liao at Hefei.":
    'นายทัพผู้ภักดีแห่งง่อจากลกกั๋ง ผู้เข้าร่วมกับ Sun Ce ตั้งแต่อายุสิบแปด นำกององครักษ์ชั้นยอดที่คัดสรรมากับมือ และสิ้นชีพขณะรบกับ Zhang Liao ที่หับป๋า',

  // wangkuang (อองของ)
  'The Governor of Henei who joined the coalition against Dong Zhuo and was crushed at Heyang Ford - a hard, proud commander who rules by fear.':
    'เจ้าเมืองโห้ลายผู้เข้าร่วมทัพพันธมิตรต่อต้าน Dong Zhuo และแตกพ่ายยับเยินที่ท่าข้ามเหอหยาง แม่ทัพผู้แข็งกร้าวและทะนงตน ปกครองผู้คนด้วยความหวาดกลัว',

  // luzhi (โลติด)
  "The great Han scholar-general, teacher of Liu Bei and Gongsun Zan, who had Zhang Jiao's Yellow Turbans besieged before a eunuch's lies brought him down.":
    'ปราชญ์และแม่ทัพผู้ยิ่งใหญ่แห่งราชวงศ์ฮั่น อาจารย์ของ Liu Bei และ Gongsun Zan ผู้เคยล้อมโจรโพกผ้าเหลืองของ Zhang Jiao ไว้จนจนมุม ก่อนจะถูกคำใส่ร้ายของขันทีโค่นลง',

  // yushe (ยูสิด)
  "A tough officer of Jing province who rode with Liu Biao's armies - a hunter's eye that never loses its prey.":
    'นายทหารผู้แกร่งกล้าแห่งเกงจิ๋ว ผู้ออกศึกร่วมกับกองทัพของ Liu Biao ดวงตานักล่าของเขาไม่เคยปล่อยให้เหยื่อหลุดรอด',

  // yuanshang (อ้วนซง)
  "Yuan Shao's handsome favourite son, who took his father's seat in Ji province and fought his brother Yuan Tan for it while Cao Cao closed in.":
    'บุตรคนโปรดรูปงามของ Yuan Shao ผู้ขึ้นครองที่นั่งของบิดาในกิจิ๋ว และรบแย่งชิงตำแหน่งกับ Yuan Tan ผู้เป็นพี่ ขณะที่ Cao Cao รุกคืบเข้ามาประชิด',

  // yushe2 (ยูสิด)
  'A Yu She of the southern hills, said to fight like a ghost in a storm - blades pass through him, and lightning follows his glaive.':
    'Yu She แห่งเทือกเขาทางใต้ ว่ากันว่าสู้รบราวกับภูตผีกลางพายุ คมดาบผ่านทะลุร่างเขาไปได้ และสายฟ้าติดตามง้าวของเขาไปทุกหนแห่ง',

  // dingfeng (เตงฮอง)
  "Wu's veteran who rose from a common soldier to Grand Marshal; in the snow at Dongxing he had his men throw off their armour and charge with short blades, routing Wei.":
    'ทหารผ่านศึกแห่งง่อผู้ไต่เต้าจากพลทหารธรรมดาจนได้เป็นแม่ทัพใหญ่ ท่ามกลางหิมะที่ตังหิน เขาสั่งให้ทหารถอดเกราะทิ้งแล้วถือดาบสั้นบุกตะลุย ตีทัพวุยแตกพ่ายไม่เป็นขบวน',

  // mawan (ม้าอ้วน)
  'A fiery officer of the western warlords Ma Teng and Han Sui, who rode against Cao Cao at Tong Pass - fast, reckless and burning for a fight.':
    'นายทหารใจร้อนดุจไฟของขุนศึกตะวันตก Ma Teng และ Han Sui ผู้ควบม้าเข้าต่อกรกับ Cao Cao ที่ด่านตงก๋วน รวดเร็ว บ้าบิ่น และกระหายการต่อสู้อยู่เสมอ',

  // dengai (เตงงาย)
  "The poor farm boy who became Wei's greatest late general: he led his army over the cliffs of Yinping wrapped in a felt blanket and took Chengdu by surprise.":
    'เด็กชาวนายากจนผู้กลายเป็นแม่ทัพผู้ยิ่งใหญ่ที่สุดของวุยในยุคปลาย เขานำทัพข้ามหน้าผาอิมเป๋งโดยห่อตัวด้วยผ้าสักหลาดกลิ้งลงไป และยึดเซงโต๋ได้โดยที่ศัตรูไม่ทันตั้งตัว',

  // huaxiong (ฮัวหยง)
  "Dong Zhuo's fearsome champion who cut down general after general of the coalition at Sishui Pass - until Guan Yu took his head before his wine went cold.":
    'ยอดขุนพลผู้น่าเกรงขามของ Dong Zhuo ผู้ฟันแม่ทัพของทัพพันธมิตรล้มลงทีละคนที่ด่านกิสุยก๋วน จนกระทั่ง Guan Yu ตัดศีรษะเขากลับมาได้ก่อนที่สุราจะทันเย็น',

  // zangba (จงป้า)
  'The bandit lord of Mount Tai who rode with Lu Bu, then served Cao Cao and held the whole eastern coast for him - wild, tough and loyal to his own.':
    'เจ้าโจรแห่งเขาไท่ซานผู้เคยร่วมรบกับ Lu Bu ก่อนจะมารับใช้ Cao Cao และรักษาชายฝั่งตะวันออกทั้งหมดไว้ให้ ดุดัน แข็งแกร่ง และภักดีต่อพวกพ้องของตนเอง',

  // lidian (ลิเตียน)
  "Cao Cao's studious young general who loved books as much as battle; humble and wise, he saved Xiahou Dun from Zhuge Liang's ambush at Bowang.":
    'ขุนพลหนุ่มผู้ใฝ่เรียนของ Cao Cao ผู้รักตำราพอ ๆ กับการศึก ถ่อมตนและเฉลียวฉลาด เขาช่วย Xiahou Dun ให้รอดพ้นจากกลซุ่มโจมตีของ Zhuge Liang ที่พกบ๋อง',

  // xiahouba (แฮหัวป๋า)
  "Xiahou Yuan's son, who fled Wei for Shu after the Sima coup and became one of Jiang Wei's finest generals - a swift rider with a fierce spear.":
    'บุตรของ Xiahou Yuan ผู้หนีจากวุยไปเข้ากับจ๊กหลังการยึดอำนาจของตระกูล Sima และกลายเป็นหนึ่งในยอดขุนพลของ Jiang Wei นักขี่ม้าผู้ว่องไวกับทวนอันดุดัน',

  // liupi (เล่าเพ็ก)
  'A Yellow Turban captain of Runan who joined Yuan Shao and sheltered Liu Bei after his defeat - a cunning raider with a poisoned blade in each hand.':
    'นายกองโจรโพกผ้าเหลืองแห่งยีหลำ ผู้เข้ากับ Yuan Shao และให้ที่พักพิงแก่ Liu Bei หลังพ่ายศึก นักปล้นเจ้าเล่ห์ผู้ถือดาบอาบยาพิษไว้ในมือทั้งสองข้าง',

  // peiyuanshao (หุยง่วนเสียว)
  'A former Yellow Turban who ran a bandit band in the hills with Zhou Cang - he begged Guan Yu to let him follow, and died at the hands of Zhao Yun.':
    'อดีตโจรโพกผ้าเหลืองผู้คุมซ่องโจรในหุบเขาร่วมกับ Zhou Cang เขาวิงวอนขอติดตาม Guan Yu และสิ้นชีพด้วยน้ำมือของ Zhao Yun',

  // mateng (ม้าเท้ง)
  'The half-Qiang warlord of Xiliang, father of Ma Chao, loved by the frontier tribes - he joined the plot against Cao Cao and paid with his life.':
    'ขุนศึกเลือดผสมชาวเกี๋ยงแห่งซีเหลียง บิดาของ Ma Chao ผู้เป็นที่รักของชนเผ่าชายแดน เขาร่วมแผนการโค่น Cao Cao และต้องชดใช้ด้วยชีวิต',

  // gaoshun (โกซุ่น)
  "Lu Bu's most loyal general, upright and silent, whose elite 'Trap-Breaker' company never lost a fight - he died at Xiapi rather than surrender.":
    "ขุนพลผู้ภักดีที่สุดของ Lu Bu ซื่อตรงและเงียบขรึม กองทหารชั้นยอด 'ทะลวงค่าย' ของเขาไม่เคยแพ้ศึก เขายอมตายที่แห้ฝือดีกว่ายอมจำนน",

  // zhangji (เตียวเจ)
  "One of Dong Zhuo's western generals who seized the capital with Li Jue and Guo Si after Dong Zhuo's death - a hard rider from the dry frontier.":
    'หนึ่งในขุนพลฝ่ายตะวันตกของ Dong Zhuo ผู้ร่วมกับ Li Jue และ Guo Si ยึดเมืองหลวงหลัง Dong Zhuo สิ้นชีพ นักขี่ม้าผู้แข็งแกร่งจากชายแดนอันแห้งแล้ง',

  // xunyu (ซุนฮก)
  "Cao Cao's great chief strategist from the Xun clan of Yingchuan, who guarded the capital, found talents like Guo Jia, and planned the victory at Guandu.":
    'กุนซือใหญ่ผู้ยิ่งใหญ่ของ Cao Cao จากตระกูล Xun แห่งเองฉวน ผู้พิทักษ์เมืองหลวง เสาะหาผู้มีปัญญาอย่าง Guo Jia และวางแผนสู่ชัยชนะที่กัวต๋อ',

  // fazheng (หวดเจ้ง)
  "Liu Bei's brilliant, ruthless strategist who planned the taking of Yizhou and the great victory at Mount Dingjun, never forgetting a kindness or a grudge.":
    'กุนซือผู้ปราดเปรื่องและเหี้ยมเกรียมของ Liu Bei ผู้วางแผนยึดเอ๊กจิ๋วและชัยชนะครั้งใหญ่ที่เขาเตงกุนสัน ไม่เคยลืมทั้งบุญคุณและความแค้น',

  // lusu (โลซก)
  "Wu's farsighted grand commander who first proposed dividing the realm in three, kept the alliance with Liu Bei alive and succeeded Zhou Yu.":
    'แม่ทัพใหญ่ผู้มองการณ์ไกลแห่งง่อ ผู้เสนอแผนแบ่งแผ่นดินเป็นสามเป็นคนแรก ประคับประคองพันธมิตรกับ Liu Bei ไว้ และสืบทอดตำแหน่งต่อจาก Zhou Yu',

  // chengyu (เทียหยก)
  "Cao Cao's bold, ruthless strategist who held Juancheng with a handful of men and helped plan the trap at Cangting.":
    'กุนซือผู้กล้าหาญและเหี้ยมเกรียมของ Cao Cao ผู้รักษาเมืองกวนเสียไว้ได้ด้วยทหารเพียงหยิบมือ และช่วยวางกลดักศัตรูที่ซองเต๋ง',

  // maxiu (ม้าฮิว)
  "Ma Teng's son who followed his father to the capital and was caught up in the plot against Cao Cao.":
    'บุตรของ Ma Teng ผู้ติดตามบิดาไปยังเมืองหลวง และถูกพัวพันเข้าไปในแผนการโค่น Cao Cao',

  // huangfusong (ฮองฮูสง)
  'The great Han general who crushed the Yellow Turban rebellion with fire at Changshe and destroyed the Zhang brothers one by one.':
    'แม่ทัพใหญ่แห่งราชวงศ์ฮั่นผู้บดขยี้กบฏโจรโพกผ้าเหลืองด้วยไฟที่เตียงเสีย และทำลายพี่น้องตระกูล Zhang ลงทีละคน',

  // lijue (ลิฉุย)
  "Dong Zhuo's brutal general who seized Chang'an after his master's death and held the Emperor hostage with Guo Si.":
    'ขุนพลผู้โหดเหี้ยมของ Dong Zhuo ผู้ยึดเตียงอานหลังนายของตนสิ้นชีพ และจับองค์จักรพรรดิไว้เป็นตัวประกันร่วมกับ Guo Si',

  // guosi (กุยกี)
  "Li Jue's partner in seizing Chang'an - a former bandit who later turned on Li Jue and tore the capital apart in their feud.":
    'คู่หูของ Li Jue ในการยึดเตียงอาน อดีตโจรผู้ภายหลังหันมาเป็นศัตรูกับ Li Jue และทำให้เมืองหลวงแหลกลาญด้วยความบาดหมางของทั้งคู่',

  // liru (ลิยู)
  "Dong Zhuo's cunning son-in-law and chief adviser, who planned the seizure of the capital and the death of the deposed young emperor.":
    'บุตรเขยเจ้าเล่ห์และที่ปรึกษาคนสำคัญของ Dong Zhuo ผู้วางแผนยึดเมืองหลวง และการปลงพระชนม์จักรพรรดิองค์น้อยที่ถูกถอดจากราชบัลลังก์',

  // zoujing (เจ้าเจ้ง)
  'The Han commandant of Youzhou who led the government troops against the Yellow Turbans - under him Liu Bei, Guan Yu and Zhang Fei won their first battle.':
    'ผู้บัญชาการทหารแห่งราชวงศ์ฮั่นประจำอิวจิ๋ว ผู้นำทัพหลวงเข้าปราบโจรโพกผ้าเหลือง ภายใต้บังคับบัญชาของเขา Liu Bei, Guan Yu และ Zhang Fei ได้ชัยในศึกแรกของพวกเขา',

  // taoqian (โตเกี๋ยม)
  'The kindly old governor of Xu Province who welcomed Liu Bei and, on his deathbed, gave him the province three times over.':
    'เจ้าเมืองชราผู้ใจดีแห่งชีจิ๋ว ผู้ต้อนรับ Liu Bei อย่างอบอุ่น และก่อนสิ้นใจได้ยกเมืองให้เขาถึงสามครั้ง',

  // dongtuna (สุนา)
  'A Nanman cave chieftain under Meng Huo, a wild axe fighter who calls the beasts of the southern jungle to battle.':
    'หัวหน้าถ้ำแห่งชนเผ่าลำมันใต้บังคับบัญชาของ Meng Huo นักรบขวานผู้ดุดันที่เรียกสัตว์ร้ายแห่งป่าดงดิบทางใต้มาร่วมรบ',

  // mulu (บกล๊กไต๋อ๋อง)
  "The sorcerer king of the Bamboo Grove in Nanman, who rode a white elephant and called wind, sand and beasts against Zhuge Liang's army.":
    'ราชาผู้วิเศษแห่งป่าไผ่ในดินแดนลำมัน ผู้ขี่ช้างเผือก และเรียกลม ทราย และฝูงสัตว์ป่าเข้าต่อกรกับทัพของ Zhuge Liang',

  // mengjie (เบ้งเจียด)
  "Meng Huo's wise elder brother, a hermit sage of the southern mountains who helped Zhuge Liang's army cure the poisoned springs.":
    'พี่ชายผู้ทรงปัญญาของ Meng Huo ฤๅษีผู้วิเศษแห่งขุนเขาทางใต้ ผู้ช่วยทัพของ Zhuge Liang แก้พิษในธารน้ำพุ',

  // liubiao (เล่าเปียว)
  'The scholarly governor of Jingzhou, one of the Eight Talents, who kept his rich province at peace while the north burned - and sheltered Liu Bei.':
    'เจ้าเมืองผู้คงแก่เรียนแห่งเกงจิ๋ว หนึ่งในแปดปราชญ์ ผู้รักษาแผ่นดินอันมั่งคั่งของตนให้สงบสุขขณะที่แดนเหนือลุกเป็นไฟ และให้ที่พักพิงแก่ Liu Bei',

  // wangyun (อ้องอุ้น)
  'The loyal Han minister who set Lu Bu against Dong Zhuo with the beautiful Diaochan - the famous Chain Stratagem that freed the court.':
    'ขุนนางผู้ภักดีแห่งราชสำนักฮั่น ผู้ยุให้ Lu Bu แตกคอกับ Dong Zhuo ด้วยนางงาม Diaochan นี่คือกลห่วงโซ่อันลือลั่นที่ปลดปล่อยราชสำนักให้เป็นอิสระ',

  // shenpei (สิมโพย)
  "Yuan Shao's stern, loyal adviser who held Ye against Cao Cao to the very end and died refusing to bow, facing north toward his lord.":
    'ที่ปรึกษาผู้เข้มงวดและภักดีของ Yuan Shao ผู้รักษาเมืองเงียบกุ๋นต้าน Cao Cao จนวาระสุดท้าย และสิ้นชีพโดยไม่ยอมก้มหัว หันหน้าไปทางทิศเหนือสู่นายของตน',

  // sunqian (ซุนเขียน)
  "Liu Bei's oldest friend and silver-tongued envoy, who followed him from Xu Province to Shu and talked allies into joining the cause.":
    'สหายเก่าแก่ที่สุดของ Liu Bei และทูตผู้มีวาทศิลป์ ผู้ติดตามเขาจากชีจิ๋วไปจนถึงจ๊ก และเกลี้ยกล่อมพันธมิตรให้มาร่วมอุดมการณ์',

  // zhonghui (จงโฮย)
  "Wei's brilliant, ambitious strategist who conquered Shu alongside Deng Ai - then plotted to rule it himself with Jiang Wei.":
    'กุนซือผู้ปราดเปรื่องและทะเยอทะยานแห่งวุย ผู้พิชิตจ๊กร่วมกับ Deng Ai แล้ววางแผนจะครองแผ่นดินนั้นเสียเองร่วมกับ Jiang Wei',

  // hejin (โฮจิ๋น)
  'The butcher-turned-Grand-General, half-brother of Empress He, who called Dong Zhuo to the capital to destroy the eunuchs - and was murdered by them first.':
    'คนขายเนื้อผู้กลายเป็นแม่ทัพใหญ่ พี่ชายต่างมารดาของพระนาง He ผู้เรียก Dong Zhuo เข้าเมืองหลวงเพื่อกวาดล้างพวกขันที แต่กลับถูกพวกขันทีสังหารเสียก่อน',

  // zhangmiao (เตียวเมา)
  'The chivalrous governor of Chenliu, a sworn friend of both Cao Cao and Yuan Shao, who later rose against Cao Cao with Lu Bu.':
    'เจ้าเมืองตันลิวผู้มีน้ำใจแบบจอมยุทธ์ สหายร่วมสาบานของทั้ง Cao Cao และ Yuan Shao ผู้ภายหลังลุกขึ้นต่อต้าน Cao Cao ร่วมกับ Lu Bu',

  // kongrong (ขงหยง)
  'A descendant of Confucius and Chancellor of Beihai, famous for giving the bigger pear to his brothers - and for a sharp tongue that finally cost him his head.':
    'ทายาทของ Confucius และเสนาบดีแห่งปักไฮ ผู้ลือชื่อจากการยกลูกสาลี่ผลใหญ่ให้พี่น้อง และจากลิ้นอันคมกริบที่สุดท้ายทำให้เขาต้องเสียหัว',

  // guanhai (กวนไฮ)
  'A fierce Yellow Turban captain who kept fighting long after Zhang Jiao fell. He besieged Beihai with a huge rebel host until Taishi Ci rode through his lines.':
    'นายกองโจรโพกผ้าเหลืองผู้ดุร้าย ผู้ยังคงสู้ต่อไปอีกนานหลังจาก Zhang Jiao ล่มสลาย เขาล้อมปักไฮด้วยกองทัพกบฏมหาศาล จนกระทั่ง Taishi Ci ควบม้าฝ่าแนวล้อมของเขาออกไปได้',

  // dengmao (เต่งเม่า)
  'A Yellow Turban officer under Cheng Yuanzhi who rode against Zhuo with fifty thousand rebels. A sharp archer who loves to set the field on fire.':
    'นายทหารโจรโพกผ้าเหลืองใต้บังคับบัญชาของ Cheng Yuanzhi ผู้ยกกบฏห้าหมื่นบุกโตกุ๋น นักธนูแม่นยำผู้ชอบจุดไฟเผาสนามรบ',

  // zhangjiao (เตียวก๊ก)
  'The Great Teacher of the Way of Great Peace and the leader of the Yellow Turbans. "The Blue Sky is dead, the Yellow Sky shall rise!" - and when he lifts his yin-yang staff, the yellow sky answers with thunder.':
    'มหาอาจารย์แห่งลัทธิมรรคาแห่งมหาสันติ และผู้นำโจรโพกผ้าเหลือง “ฟ้าครามสิ้นแล้ว ฟ้าเหลืองจักผงาด!” และเมื่อเขาชูไม้เท้าหยินหยางขึ้น ฟ้าเหลืองก็ตอบรับด้วยเสียงฟ้าคำราม',

  // zhangbao (เตียวโป้)
  'Zhang Jiao’s wild younger brother, the General of Earth of the Yellow Turbans. Red dreadlocks, a huge chipped great-sword and a laugh you can hear across the battlefield.':
    'น้องชายจอมบ้าระห่ำของ Zhang Jiao ขุนพลแห่งพสุธาของโจรโพกผ้าเหลือง ผมเดรดล็อกสีแดง ถือดาบใหญ่บิ่นเล่มมหึมา และมีเสียงหัวเราะที่ดังก้องไปทั่วสนามรบ',

  // zhangliang (เตียวเหลียง)
  'The youngest of the three Zhang brothers, the General of Men of the Yellow Turbans. A calm, bearded archer who held Guangzong against the whole Han army.':
    'น้องคนสุดท้องของสามพี่น้องตระกูล Zhang ขุนพลแห่งมนุษย์ของโจรโพกผ้าเหลือง นักธนูไว้เคราผู้สุขุม ผู้รักษาเมืองกองจงไว้ต้านกองทัพฮั่นทั้งกองทัพ',

  // liaohua (เลียวฮัว)
  'A one-time Yellow Turban who joined Guan Yu and lived to serve Shu to the very end. A helmeted veteran archer whose arrows are dipped in a deadly venom.':
    'อดีตโจรโพกผ้าเหลืองผู้เข้ากับ Guan Yu และมีชีวิตอยู่รับใช้จ๊กจนถึงวาระสุดท้าย นักธนูทหารผ่านศึกสวมหมวกเกราะ ผู้จุ่มลูกธนูในพิษร้ายแรง',

  // yujin (อิกิ๋ม)
  'One of the five elite generals of Wei, famous for the iron discipline of his troops. A proud commander in white-and-gold armour who holds the line behind his sun shield.':
    'หนึ่งในห้ายอดขุนพลแห่งวุย ขึ้นชื่อด้วยวินัยเหล็กของกองทหาร แม่ทัพผู้ทะนงในเกราะขาวทอง ผู้ยืนหยัดรักษาแนวรบอยู่หลังโล่ตะวันของเขา',

  // jiangqin (เจียวขิม)
  'A one-time river pirate who became a loyal general of Wu. Cheerful, brave and always followed by his little tiger cub, who fights as hard as he does.':
    'อดีตโจรสลัดแม่น้ำผู้กลายเป็นขุนพลผู้ภักดีแห่งง่อ ร่าเริง กล้าหาญ และมีลูกเสือตัวน้อยติดตามเสมอ ซึ่งสู้ดุเดือดไม่แพ้เจ้านายของมัน',

  // dongmin (ตั๋งห้อง)
  'A stern Wei shield officer with a big moustache and a dragon-crest shield. Where he plants his war banner, the line does not break.':
    'นายทหารถือโล่ผู้เคร่งขรึมแห่งวุย หนวดดกหนา ถือโล่ตรามังกร ที่ใดที่เขาปักธงศึก แนวรบที่นั่นไม่มีวันแตก',

  // caoren (โจหยิน)
  'Cao Cao’s cousin and the great defender of Wei, who held Fan Castle against Guan Yu’s flood. A calm young general in white-and-jade armour, with a little white bear cub at his side.':
    'ลูกพี่ลูกน้องของ Cao Cao และผู้พิทักษ์ยิ่งใหญ่แห่งวุย ผู้รักษาเมืองอ้วนเสียไว้ได้แม้ต้องเผชิญอุทกภัยของ Guan Yu ขุนพลหนุ่มผู้สุขุมในเกราะขาวหยก มีลูกหมีขาวตัวน้อยอยู่เคียงข้าง',

  // heyi (โฮงี)
  'A Yellow Turban chief of Runan with long wild hair and a goatee, who fights behind an eye-sigil shield with his loyal wild boar Tusker at his side.':
    'หัวหน้าโจรโพกผ้าเหลืองแห่งยีหลำ ผมยาวรุงรังและไว้เคราแพะ ผู้สู้อยู่หลังโล่ตราดวงตา โดยมี Tusker หมูป่าคู่ใจอยู่เคียงข้าง',

  // gongsunyuan (กองซุนเยี่ยน)
  'The proud lord of Liaodong in white-and-silver armour with a silver horse shield, who never trusted Wei or Wu - and whose panda Bamboo never leaves his side.':
    'เจ้าครองเลียวตั๋งผู้ทะนงในเกราะขาวเงิน ถือโล่ลายม้าสีเงิน ผู้ไม่เคยไว้ใจทั้งวุยและง่อ และมี Bamboo แพนด้าที่ไม่เคยห่างกายเขา',

  // mengyou (เบ้งฮิว)
  'Meng Huo’s younger brother, a cheerful Nanman shield warrior in leopard skin and feathers, with an elephant shield and a curved jungle blade - and Ember, a red panda who hisses at anyone who comes too close.':
    'น้องชายของ Meng Huo นักรบโล่ชาวลำมันผู้ร่าเริง สวมหนังเสือดาวและขนนก ถือโล่ลายช้างและดาบโค้งแห่งป่าดงดิบ พร้อมด้วย Ember แพนด้าแดงที่ขู่ฟ่อใส่ใครก็ตามที่เข้าใกล้เกินไป',

  // yuanxi (อ้วนฮี)
  'Yuan Shao’s second son, here a cheeky river fighter in teal-and-red lacquered armour with a wave shield and a short broad dao - and Bristle, a hedgehog who rolls into anyone who comes too close.':
    'บุตรคนรองของ Yuan Shao ในที่นี้เป็นนักรบแห่งสายน้ำจอมแสบ ในเกราะลงรักสีเขียวน้ำทะเลและแดง ถือโล่ลายคลื่นและดาบสั้นใบกว้าง พร้อมด้วย Bristle เม่นที่กลิ้งพุ่งใส่ใครก็ตามที่เข้าใกล้เกินไป',

  // gunner
  'A young gunslinger in luxurious black silk - Moon Shadow, a quiet boy with twin silver-crescent pistols, or Twin Peony, a graceful girl with twin golden pistols (pick the look on the Heroes screen).':
    'มือปืนรุ่นเยาว์ในชุดไหมดำหรูหรา จะเป็น Moon Shadow เด็กหนุ่มเงียบขรึมกับปืนพกคู่ลายจันทร์เสี้ยวสีเงิน หรือ Twin Peony เด็กสาวผู้สง่างามกับปืนพกคู่สีทองก็ได้ (เลือกรูปลักษณ์ได้ที่หน้าฮีโร่)',

  // bomber
  'A young bomb-maker of the eastern festivals - Firecracker Kid, a cheeky boy with a bandolier of firecrackers, or Spark Peony, a bright girl in a red peony qipao (pick the look on the Heroes screen). Lobs round bombs over the front line.':
    'นักประดิษฐ์ระเบิดรุ่นเยาว์แห่งงานเทศกาลตะวันออก จะเป็น Firecracker Kid เด็กชายจอมแสบกับสายสะพายประทัด หรือ Spark Peony เด็กสาวสดใสในชุดกี่เพ้าลายดอกโบตั๋นสีแดงก็ได้ (เลือกรูปลักษณ์ได้ที่หน้าฮีโร่) ขว้างระเบิดลูกกลมข้ามแนวหน้าไปถล่มศัตรู',

  // spearman
  'A young spear fighter of the eastern lands - White Horse Lancer, a silver-haired knight in a white cape, or Plum Blossom Spear, a bright girl with a red-tasselled spear (pick the look on the Heroes screen). Strikes from reach and charges in like a comet.':
    'นักรบทวนรุ่นเยาว์แห่งดินแดนตะวันออก จะเป็น White Horse Lancer อัศวินผมเงินในผ้าคลุมสีขาว หรือ Plum Blossom Spear เด็กสาวสดใสกับทวนพู่แดงก็ได้ (เลือกรูปลักษณ์ได้ที่หน้าฮีโร่) โจมตีจากระยะไกลและพุ่งทะยานเข้าใส่ดั่งดาวหาง',

  // shieldman
  'A young sword-and-shield guard of the northern gates - Snow Sentinel, a white-haired boy in silver armour with a snowflake shield, or Turtle Lass, a girl in jade armour with a turtle-shell shield (pick the look on the Heroes screen), and Snowy, the loyal white dog. Stands in front, takes the hits and throws his shield like a comet.':
    'องครักษ์ดาบและโล่รุ่นเยาว์แห่งประตูเมืองทางเหนือ จะเป็น Snow Sentinel เด็กชายผมขาวในเกราะเงินกับโล่ลายเกล็ดหิมะ หรือ Turtle Lass เด็กสาวในเกราะหยกกับโล่กระดองเต่าก็ได้ (เลือกรูปลักษณ์ได้ที่หน้าฮีโร่) พร้อมด้วย Snowy สุนัขขาวผู้ภักดี ยืนรับการโจมตีอยู่แนวหน้า และขว้างโล่พุ่งไปดั่งดาวหาง',

  // cap_dianwei5 (เตียนอุย (โพกผ้าเหลือง))
  'Cao Cao’s giant bodyguard, ugly, loyal and terribly strong. At Wancheng he held the gate alone so his lord could escape. Where he stands, nobody passes.':
    'องครักษ์ร่างยักษ์ของ Cao Cao หน้าตาอัปลักษณ์ ภักดี และแข็งแรงอย่างน่าสะพรึง ที่อ้วนเซีย เขายืนเฝ้าประตูเพียงลำพังเพื่อให้นายของตนหนีรอด ที่ใดที่เขายืนอยู่ ไม่มีผู้ใดผ่านไปได้',

  // cap_xuzhu6 (เคาทู)
  'Cao Cao’s giant bodyguard, the "Tiger Fool": slow to speak, terrible with his huge spiked mace. He wrestled Ma Chao bare-chested and held the line at Tong Pass.':
    'องครักษ์ร่างยักษ์ของ Cao Cao ฉายา “เสือโง่” พูดจาเชื่องช้าแต่น่ากลัวเหลือเกินกับกระบองหนามยักษ์ เขาเปลือยอกต่อสู้กับ Ma Chao และรักษาแนวรบไว้ได้ที่ด่านตงก๋วน',

  // miko (มิโกะ)
  'A brave shrine maiden of Peach Blossom Village who sweeps the Yellow Turbans away with her long naginata.':
    'นักบวชหญิงแห่งศาลเจ้าผู้กล้าหาญแห่งหมู่บ้านดอกท้อ ผู้กวาดโจรโพกผ้าเหลืองให้กระเด็นด้วยง้าวนางินาตะด้ามยาวของเธอ',

  // rosethief (นามิ)
  'A quick rose-red thief of Peach Blossom Village who loves to trick the Yellow Turbans.':
    'หัวขโมยสีแดงกุหลาบผู้ว่องไวแห่งหมู่บ้านดอกท้อ ผู้ชอบหลอกล่อโจรโพกผ้าเหลืองให้หัวปั่น',

};
export default DICT;
