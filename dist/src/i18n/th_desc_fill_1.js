// Thai for the hero descriptions (data/heroes.js HEROES.<id>.desc) that had none (2026-10-28, user: "Hero description (ไทย) แปลให้หมด"), part 1.
// Keys = the exact English text. Hero names stay in Latin script.
const DICT = {
  // jiangwei
  "The brave young general who learned war from Zhuge Liang himself. He carries the plans of his master in his head and a bandolier of bombs on his chest, and he never gives up the march north.": "ขุนพลหนุ่มผู้กล้าหาญที่ร่ำเรียนวิชาการศึกจาก Zhuge Liang โดยตรง เขาจดจำแผนการของอาจารย์ไว้ในหัว คาดสายระเบิดไว้เต็มอก และไม่เคยละทิ้งการยกทัพขึ้นเหนือ",
  // weiyan
  "A fierce, proud general of Shu who loved daring raids through hidden valleys. Zhuge Liang said he had a rebel bone behind his head. He strikes from where nobody is looking.": "ขุนพลแห่งจ๊กผู้ดุดันและทะนงตน ชื่นชอบการจู่โจมอย่างอาจหาญผ่านหุบเขาลับ Zhuge Liang กล่าวว่าเขามีกระดูกกบฏอยู่ที่ท้ายทอย เขาจู่โจมจากที่ที่ไม่มีใครทันระวัง",
  // caocao
  "The ambitious lord of Wei, a brilliant general and a poet. He reads every battle like a poem and rewrites it in his favour. Better that he betrays the world than the world betrays him.": "เจ้าครองแคว้นวุยผู้ทะเยอทะยาน ทั้งเป็นแม่ทัพอัจฉริยะและกวี เขาอ่านทุกสมรภูมิดั่งบทกวี แล้วเขียนมันใหม่ให้เป็นคุณแก่ตน ยอมให้ข้าทรยศคนทั้งแผ่นดิน ดีกว่าให้คนทั้งแผ่นดินทรยศข้า",
  // dianwei
  "Cao Cao’s giant bodyguard, ugly, loyal and terribly strong. At Wancheng he held the gate alone so his lord could escape. Where he stands, nobody passes.": "องครักษ์ร่างยักษ์ของ Cao Cao หน้าตาน่าเกลียด จงรักภักดี และแข็งแกร่งน่าสะพรึง ที่อ้วนเซีย เขายืนรักษาประตูอยู่เพียงลำพังเพื่อให้นายหนีรอด ที่ใดเขายืนอยู่ ที่นั่นไม่มีผู้ใดผ่านไปได้",
  // xuzhu
  "Cao Cao’s giant bodyguard, the \"Tiger Fool\": slow to speak, terrible with his huge spiked mace. He wrestled Ma Chao bare-chested and held the line at Tong Pass.": "องครักษ์ร่างยักษ์ของ Cao Cao ฉายา \"เสือโง่\" พูดจาเชื่องช้า แต่น่ากลัวยิ่งนักเมื่อกวัดแกว่งกระบองหนามยักษ์ เขาถอดเสื้อปล้ำสู้กับ Ma Chao และยันแนวรบไว้ที่ด่านตงก๋วน",
  // gongsunkang
  "The stubborn lord of far Liaodong, son of Gongsun Du. Wrapped in white tiger fur against the northern cold, he settles every argument with a huge spiked mace.": "เจ้าเมืองเลียวตั๋งอันห่างไกลผู้ดื้อรั้น บุตรของ Gongsun Du เขาห่มขนเสือขาวกันความหนาวเหน็บแห่งแดนเหนือ และยุติทุกข้อโต้เถียงด้วยกระบองหนามยักษ์",
  // xiahouyuan
  "Cao Cao’s lightning-fast general: \"three days, five hundred li; six days, a thousand\". His arrows fly before the enemy even sees him coming.": "ขุนพลผู้รวดเร็วดั่งสายฟ้าของ Cao Cao \"สามวันห้าร้อยลี้ หกวันพันลี้\" ลูกธนูของเขาพุ่งมาถึงก่อนที่ศัตรูจะทันเห็นเขาด้วยซ้ำ",
  // hansui
  "The old fox of Liang province in the far northwest: warlord, rebel and Ma Teng’s sworn brother. Wrapped in leopard fur, he shoots arrows that go through a whole line of men.": "จิ้งจอกเฒ่าแห่งเลียงจิ๋วทางตะวันตกเฉียงเหนืออันไกลโพ้น ทั้งเป็นขุนศึก กบฏ และพี่น้องร่วมสาบานของ Ma Teng เขาห่มขนเสือดาว ยิงธนูทะลุทหารได้ทั้งแถว",
  // yuantan
  "Yuan Shao’s eldest son, the governor of Qingzhou. A quiet, stubborn ranger who hunts in the northern winters; his arrows carry the cold of the snowfields.": "บุตรคนโตของ Yuan Shao เจ้าเมืองเฉงจิ๋ว นักแม่นธนูผู้เงียบขรึมและดื้อรั้นที่ออกล่าในฤดูหนาวแดนเหนือ ลูกธนูของเขาพาความเยือกเย็นแห่งทุ่งหิมะมาด้วย",
  // huojun
  "The young loyal officer of Shu who held Jiameng Pass for a whole year with a few hundred men. Calm as a river, his arrows flow like water and soak the enemy line.": "นายทหารหนุ่มผู้ภักดีแห่งจ๊ก ที่รักษาด่านแฮเบ๋งไว้ได้ตลอดทั้งปีด้วยกำลังพลเพียงไม่กี่ร้อย สุขุมดั่งสายน้ำ ลูกธนูของเขาไหลหลากดั่งกระแสน้ำ ท่วมแนวรบของศัตรูจนชุ่มโชก",
  // xuhuang
  "One of Cao Cao’s Five Elite Generals, famous for iron discipline. At Fancheng his great axe broke Guan Yu’s siege; Cao Cao said he fought like the great Zhou Yafu.": "หนึ่งในห้าขุนพลยอดฝีมือของ Cao Cao เลื่องลือด้วยวินัยเหล็ก ที่ฮวนเซีย ขวานใหญ่ของเขาทำลายวงล้อมของ Guan Yu จน Cao Cao กล่าวว่าเขารบได้ดุจ Zhou Yafu ผู้ยิ่งใหญ่",
  // zhangliao
  "Wei’s most feared general: at Hefei he charged Sun Quan’s hundred thousand with eight hundred riders, and in Wu children stopped crying at his name.": "ขุนพลที่น่าเกรงขามที่สุดของวุย ที่หับป๋า เขานำทหารม้าแปดร้อยบุกตะลุยทัพแสนของ Sun Quan จนเด็ก ๆ ในง่อหยุดร้องไห้เมื่อได้ยินชื่อเขา",
  // jiling
  "Yuan Shu’s fierce champion; he once faced Guan Yu for thirty bouts. Loud, bearded and impossible to scare.": "ขุนพลคู่ใจผู้ดุดันของ Yuan Shu ครั้งหนึ่งเคยดวลกับ Guan Yu ถึงสามสิบเพลง เสียงดัง หนวดเครารุงรัง และไม่มีอะไรทำให้เขาหวาดกลัวได้",
  // gongsundu
  "The scarred, ruthless lord who carved out Liaodong for himself far in the north-east, father of Gongsun Kang. He strikes first and asks later.": "เจ้าครองแคว้นผู้เต็มไปด้วยแผลเป็นและโหดเหี้ยม ผู้แผ้วถางเลียวตั๋งทางตะวันออกเฉียงเหนืออันไกลโพ้นขึ้นเป็นของตน บิดาของ Gongsun Kang เขาลงมือก่อนแล้วค่อยถามทีหลัง",
  // guojia
  "Cao Cao’s brilliant young strategist who read every enemy like an open book. Frail and fond of wine, he died young on the cold northern campaign - \"If Guo Jia lived, I would not have lost at Red Cliffs.\"": "กุนซือหนุ่มอัจฉริยะของ Cao Cao ผู้อ่านศัตรูทุกคนออกเหมือนหนังสือที่เปิดกาง ร่างกายอ่อนแอและรักสุรา เขาสิ้นชีพตั้งแต่ยังหนุ่มในศึกแดนเหนืออันหนาวเหน็บ - \"หาก Guo Jia ยังอยู่ ข้าคงไม่แพ้ที่เซ็กเพ็ก\"",
  // xiahoudun
  "Cao Cao’s cousin and most trusted general. An arrow took his left eye; he pulled it out, ate it - \"the essence of my parents must not be wasted\" - and killed the archer.": "ญาติผู้น้องและขุนพลที่ Cao Cao ไว้ใจที่สุด ลูกธนูดอกหนึ่งปักตาซ้ายของเขา เขาดึงมันออกแล้วกลืนลูกตาลงไป - \"เลือดเนื้อของบิดามารดาจะทิ้งขว้างมิได้\" - แล้วสังหารพลธนูผู้นั้น",
  // gongsungong
  "Gongsun Du’s quiet son, a scholar of the frozen north-east who ruled Liaodong after his brother Kang. Calm as a winter lake - and just as cold.": "บุตรผู้เงียบขรึมของ Gongsun Du บัณฑิตแห่งแดนตะวันออกเฉียงเหนืออันเยือกแข็ง ผู้ปกครองเลียวตั๋งต่อจากพี่ชาย Kang สงบนิ่งดั่งทะเลสาบในฤดูหนาว - และเย็นชาไม่แพ้กัน",
  // chendeng
  "The brilliant, lazy-smiling governor of Guangling who helped Cao Cao bring down Lu Bu, then flooded Sun Ce’s army back across the river.": "เจ้าเมืองกองเหลงผู้ปราดเปรื่องที่ยิ้มอย่างเกียจคร้าน ผู้ช่วย Cao Cao โค่น Lu Bu แล้วยังปล่อยน้ำท่วมทัพของ Sun Ce จนต้องถอยกลับข้ามแม่น้ำไป",
  // simayi
  "Wei’s patient, cunning grand strategist - Zhuge Liang’s great rival, who simply waited him out on the Wuzhang plains. They say he could turn his head all the way round, like a wolf.": "มหากุนซือผู้อดทนและเจ้าเล่ห์แห่งวุย คู่ปรับคนสำคัญของ Zhuge Liang ผู้เพียงแค่รอจนอีกฝ่ายหมดแรงที่ทุ่งอู่จั้ง ว่ากันว่าเขาหันศีรษะไปข้างหลังได้รอบตัวดุจหมาป่า",
  // zhugejin
  "Zhuge Liang’s elder brother, who served Wu while his brother served Shu - a calm, honest envoy who met his brother only in public, never in private.": "พี่ชายของ Zhuge Liang ผู้รับใช้ง่อขณะที่น้องชายรับใช้จ๊ก ทูตผู้สุขุมและซื่อตรง ที่พบน้องชายเฉพาะต่อหน้าธารกำนัล ไม่เคยพบกันเป็นการส่วนตัวเลย",
  // sunquan
  "The young lord of Wu, who took the throne at eighteen and beat Cao Cao at Red Cliffs. Green-eyed, red-bearded, bold - he once fought a tiger, and now keeps one.": "เจ้าครองแคว้นง่อผู้เยาว์วัย ขึ้นครองอำนาจตั้งแต่อายุสิบแปดและพิชิต Cao Cao ที่เซ็กเพ็ก ตาสีเขียว เคราสีแดง กล้าหาญ - ครั้งหนึ่งเคยสู้กับเสือ และบัดนี้เลี้ยงเสือไว้ตัวหนึ่ง",
  // ganning
  "A river pirate who wore bells at his waist so everyone heard him coming. He joined Wu and once raided Cao Cao’s camp at night with only a hundred men - and lost none.": "โจรสลัดแห่งสายน้ำผู้ผูกกระดิ่งไว้ที่เอว ให้ทุกคนได้ยินเมื่อเขามาถึง เขาเข้าร่วมกับง่อ และครั้งหนึ่งเคยปล้นค่าย Cao Cao ยามวิกาลด้วยทหารเพียงร้อยนาย - โดยไม่เสียไปสักคน",
  // zhoutai
  "Sun Quan’s silent bodyguard, who took twelve spear wounds shielding his lord. At a feast Sun Quan pointed at every scar and drank a toast to each one.": "องครักษ์ผู้เงียบงันของ Sun Quan ผู้รับบาดแผลจากหอกถึงสิบสองแผลเพื่อปกป้องนาย ในงานเลี้ยง Sun Quan ชี้ไปที่แผลเป็นทีละแผล แล้วดื่มคารวะให้แต่ละแผล",
  // taishici
  "A Wu warrior famous for his honour. He fought Sun Ce to a draw - Sun Ce grabbed his helmet, he grabbed Sun Ce’s halberd - and from that day served him loyally.": "นักรบแห่งง่อผู้เลื่องลือในเกียรติยศ เขาสู้กับ Sun Ce จนเสมอกัน - Sun Ce คว้าหมวกเกราะของเขา เขาคว้าทวนของ Sun Ce - และนับแต่วันนั้นก็รับใช้ Sun Ce อย่างภักดี",
  // sunce
  "Sun Jian’s eldest son, the bold \"Little Conqueror\" who took the whole of Jiangdong in a few short years, with his sworn brother Zhou Yu at his side.": "บุตรคนโตของ Sun Jian \"ฌ้อปาอ๋องน้อย\" ผู้กล้าหาญ ที่ยึดกังตั๋งได้ทั้งหมดในเวลาเพียงไม่กี่ปี โดยมีพี่น้องร่วมสาบาน Zhou Yu อยู่เคียงข้าง",
  // caohong
  "Cao Cao’s cousin, who gave his own horse to Cao Cao when the lord was cornered: \"The world can do without Cao Hong, but not without you.\"": "ญาติผู้น้องของ Cao Cao ผู้ยกม้าของตนให้ Cao Cao ยามนายถูกไล่ต้อนจนจนมุม: \"แผ่นดินขาด Cao Hong ได้ แต่ขาดท่านไม่ได้\"",
  // lumeng
  "A rough soldier who studied hard at Sun Quan’s urging until people said he was “no longer the Lu Meng of Wu”. He took Jingzhou from Guan Yu with soldiers disguised as merchants.": "ทหารหยาบกระด้างที่หมั่นศึกษาตามคำแนะนำของ Sun Quan จนผู้คนกล่าวว่าเขา “ไม่ใช่ Lu Meng แห่งง่อคนเดิมอีกแล้ว” เขายึดเกงจิ๋วจาก Guan Yu ด้วยทหารที่ปลอมตัวเป็นพ่อค้า",
  // caimao
  "Liu Biao’s scheming naval commander of Jingzhou, who handed the fleet to Cao Cao. A master of the river - and of traps.": "แม่ทัพเรือเจ้าเล่ห์แห่งเกงจิ๋วของ Liu Biao ผู้ยกกองเรือให้แก่ Cao Cao เจ้าแห่งสายน้ำ - และเจ้าแห่งกับดัก",
  // gongsunxi
  "A crafty general who travels as a merchant with a satchel full of \"goods\". The goods tend to explode.": "ขุนพลเจ้าเล่ห์ที่เดินทางในคราบพ่อค้า พร้อมย่ามที่เต็มไปด้วย \"สินค้า\" ซึ่งสินค้าพวกนั้นมักจะระเบิดได้",
  // sunjian
  "Father of Sun Ce and Sun Quan, the fierce \"Tiger of Jiangdong\" who reached Luoyang first and found the Imperial Jade Seal. His war tiger never leaves his side.": "บิดาของ Sun Ce และ Sun Quan \"พยัคฆ์แห่งกังตั๋ง\" ผู้ดุดัน ผู้บุกถึงลกเอี๋ยงก่อนใครและพบตราหยกแผ่นดิน เสือศึกของเขาไม่เคยห่างกายเลย",
  // luxun
  "The quiet young scholar-general of Wu whom everyone underestimated - until he burned Liu Bei’s seven hundred li of camps at Yiling.": "บัณฑิตขุนพลหนุ่มผู้เงียบขรึมแห่งง่อที่ทุกคนดูแคลน - จนกระทั่งเขาเผาค่ายของ Liu Bei ที่ทอดยาวเจ็ดร้อยลี้ที่อิเหลง",
  // lingtong
  "Son of Ling Cao, who fell to Gan Ning’s arrow. Ling Tong hated Gan Ning for years - until Gan Ning saved his life, and the two became brothers in arms.": "บุตรของ Ling Cao ผู้ล้มลงด้วยลูกธนูของ Gan Ning Ling Tong เกลียดชัง Gan Ning อยู่หลายปี - จนกระทั่ง Gan Ning ช่วยชีวิตเขาไว้ ทั้งสองจึงกลายเป็นพี่น้องร่วมรบ",
  // zhouyu
  "Wu’s brilliant, handsome grand commander and Sun Ce’s sworn brother. At Red Cliffs his fire ships turned Cao Cao’s great fleet into a sea of flames.": "มหาขุนพลรูปงามผู้ปราดเปรื่องแห่งง่อ และพี่น้องร่วมสาบานของ Sun Ce ที่เซ็กเพ็ก เรือไฟของเขาเปลี่ยนกองเรือมหึมาของ Cao Cao ให้กลายเป็นทะเลเพลิง",
  // zhujun
  "A seasoned Han general who crushed the Yellow Turbans beside Huangfu Song. Calm, exact, and still the best shot in the camp.": "ขุนพลฮั่นผู้ช่ำชองศึก ผู้ปราบโจรโพกผ้าเหลืองเคียงข้าง Huangfu Song สุขุม แม่นยำ และยังคงเป็นมือธนูที่เก่งที่สุดในค่าย",
  // dingyuan
  "The stern governor of Bing Province who adopted Lu Bu as his son - and was betrayed by him for a red horse and a promise from Dong Zhuo.": "เจ้าเมืองเปงจิ๋วผู้เข้มงวด ผู้รับ Lu Bu เป็นบุตรบุญธรรม - แล้วถูกเขาทรยศเพื่อแลกกับม้าสีแดงตัวหนึ่งและคำสัญญาจาก Dong Zhuo",
  // lubu2
  "The mightiest warrior under heaven - \"among men, Lu Bu; among horses, Red Hare\". When he steps onto the field a purple-black smoke rolls in and every enemy trembles.": "ยอดนักรบผู้เกรียงไกรที่สุดใต้หล้า - \"ในหมู่คนมี Lu Bu ในหมู่ม้ามีเซ็กเธาว์\" เมื่อเขาก้าวลงสนามรบ ควันสีม่วงดำจะม้วนตัวเข้ามา และศัตรูทุกคนต่างสั่นสะท้าน",
  // yuanshu
  "The proud lord of Huainan who seized the Imperial Jade Seal and crowned himself emperor. Greedy, vain - and a deadly shot with his golden musket.": "เจ้าครองห้วยหนำผู้หยิ่งผยอง ผู้ยึดตราหยกแผ่นดินและสถาปนาตนเป็นฮ่องเต้ ละโมบ ขี้โอ่ - และยิงแม่นจนน่ากลัวด้วยปืนคาบศิลาทองคำของเขา",
  // yuanshao
  "The proud head of the great Yuan clan, leader of the coalition against Dong Zhuo and once the mightiest lord of the north - until Cao Cao burned his grain at Guandu.": "ประมุขผู้หยิ่งทะนงแห่งตระกูลอ้วนอันยิ่งใหญ่ ผู้นำทัพพันธมิตรต่อต้าน Dong Zhuo และเคยเป็นเจ้าครองแคว้นที่เกรียงไกรที่สุดแห่งแดนเหนือ - จนกระทั่ง Cao Cao เผาเสบียงของเขาที่กัวต๋อ",
  // yuejin
  "Small in body but huge in courage - always the first over the enemy wall. One of the five great generals of Cao Cao.": "ร่างกายเล็ก แต่ความกล้าใหญ่หลวง - เป็นคนแรกที่ปีนข้ามกำแพงศัตรูเสมอ หนึ่งในห้าขุนพลใหญ่ของ Cao Cao",
  // zhugeke
  "The brilliant son of Zhuge Jin, famous for his quick wit since childhood. Later he ruled Wu as regent - proud, bold, and never short of an answer.": "บุตรผู้ปราดเปรื่องของ Zhuge Jin เลื่องลือในไหวพริบว่องไวมาตั้งแต่เด็ก ภายหลังได้ปกครองง่อในฐานะผู้สำเร็จราชการ - ทะนงตน กล้าหาญ และไม่เคยจนคำตอบ",
  // dongzhuo
  "The cruel, greedy warlord of Liang who seized the capital and made the child emperor his puppet. He buys loyalty with gold - and crushes everyone else with his huge sword.": "ขุนศึกแห่งเลียงจิ๋วผู้โหดร้ายและละโมบ ผู้ยึดเมืองหลวงและตั้งฮ่องเต้เด็กเป็นหุ่นเชิด เขาซื้อความภักดีด้วยทองคำ - และบดขยี้คนที่เหลือด้วยดาบยักษ์ของเขา",
  // zhanghe
  "A graceful, clever general of Wei who loved fine things and knew every hill and pass. He faced Zhuge Liang for years and was feared for how swiftly he moved.": "ขุนพลแห่งวุยผู้สง่างามและเฉลียวฉลาด รักของงดงาม และรู้จักทุกเนินเขาและช่องเขา เขาประจันกับ Zhuge Liang อยู่หลายปี และเป็นที่หวาดเกรงด้วยความรวดเร็วในการเคลื่อนทัพ",
  // yangang
  "A swift cavalry captain of Gongsun Zan, who led the charge at the Jie Bridge against Yuan Shao. Fast as the wind and deadly with the spear.": "นายกองทหารม้าผู้ว่องไวของ Gongsun Zan ผู้นำการบุกที่สะพานกำเกี้ยวเข้าตี Yuan Shao เร็วดั่งสายลมและร้ายกาจด้วยทวน",
  // gongsunzan
  "The proud lord of Youzhou who led the famous White Horse Volunteers against the northern tribes. Liu Bei’s old classmate and Zhao Yun’s first lord.": "เจ้าเมืองอิวจิ๋วผู้หยิ่งทะนง ผู้นำกองทหารม้าขาวอันเลื่องชื่อออกรบกับชนเผ่าทางเหนือ เพื่อนร่วมสำนักเก่าของ Liu Bei และนายคนแรกของ Zhao Yun",
  // yanliang
  "One of the two mightiest champions of Yuan Shao. Fearless and fast, he cut down Cao Cao’s officers at Baima - until Guan Yu charged straight through the army to meet him.": "หนึ่งในสองยอดขุนพลผู้เกรียงไกรที่สุดของ Yuan Shao ไม่กลัวสิ่งใดและรวดเร็ว เขาฟันนายทหารของ Cao Cao ล้มลงที่แปะแบ๊ - จนกระทั่ง Guan Yu ควบม้าตะลุยฝ่ากลางทัพเข้ามาพบเขา",
  // gongsunfan
  "A cousin of Gongsun Zan and a fierce young officer of Youzhou. Quick, reckless and dangerous up close with a katar on each fist.": "ญาติของ Gongsun Zan และนายทหารหนุ่มผู้ดุดันแห่งอิวจิ๋ว ว่องไว บุ่มบ่าม และอันตรายยิ่งในระยะประชิดด้วยกาตาร์บนกำปั้นทั้งสองข้าง",
  // zhangbao2
  "Zhang Fei’s eldest son - loud, brave and quick with the spear like his father. He rode beside Guan Xing and swore to avenge his father and uncle.": "บุตรคนโตของ Zhang Fei - เสียงดัง กล้าหาญ และใช้ทวนได้ว่องไวเหมือนบิดา เขาควบม้าเคียงข้าง Guan Xing และสาบานจะล้างแค้นให้บิดาและลุง",
  // guanxing
  "Guan Yu’s son, young and fierce, who fought beside Zhang Bao to avenge his father. Quick with the spear and quicker to charge.": "บุตรของ Guan Yu หนุ่มแน่นและดุดัน ผู้ร่วมรบเคียงข้าง Zhang Bao เพื่อล้างแค้นให้บิดา ว่องไวด้วยทวน และว่องไวยิ่งกว่าในการบุกตะลุย",
  // wenchou
  "Yuan Shao’s other great champion beside Yan Liang - a fearsome brawler who once fought Zhao Yun to a standstill. Many swear he came back from death itself.": "ยอดขุนพลอีกคนของ Yuan Shao คู่กับ Yan Liang - นักสู้ผู้น่าสะพรึงที่เคยสู้กับ Zhao Yun จนไม่มีใครแพ้ชนะ หลายคนสาบานว่าเขาฟื้นคืนชีพจากความตายมาแล้ว",
  // handang
  "One of Sun Jian’s oldest officers, who served three generations of the Sun family. Calm, patient and deadly from the shadows.": "หนึ่งในนายทหารเก่าแก่ที่สุดของ Sun Jian ผู้รับใช้ตระกูลซุนมาถึงสามรุ่น สุขุม อดทน และร้ายกาจจากในเงามืด",
  // menghuo
  "The proud king of the southern tribes, captured seven times by Zhuge Liang and released seven times until he swore loyalty. He rides to war beside spirit elephants.": "ราชาผู้หยิ่งทะนงแห่งชนเผ่าทางใต้ ถูก Zhuge Liang จับได้เจ็ดครั้งและปล่อยตัวไปเจ็ดครั้ง จนในที่สุดยอมสาบานภักดี เขาออกศึกเคียงข้างช้างวิญญาณ",
  // chengong
  "The principled strategist who freed Cao Cao, then left him in disgust and served Lu Bu to the end. Calm as still water, and just as deep.": "กุนซือผู้ยึดมั่นในหลักการ ผู้ปล่อยตัว Cao Cao แล้วจากไปด้วยความรังเกียจ และรับใช้ Lu Bu จนวาระสุดท้าย สงบนิ่งดั่งน้ำนิ่ง และลึกซึ้งไม่แพ้กัน",
  // xushu
  "Liu Bei's first great strategist, who beat Cao Ren at Xinye, then left to save his mother - and swore never to give Cao Cao a single plan. Before leaving, he named Zhuge Liang.": "กุนซือคนสำคัญคนแรกของ Liu Bei ผู้ตีชนะ Cao Ren ที่ซินเอี๋ย แล้วจากไปเพื่อช่วยมารดา - และสาบานว่าจะไม่ถวายแผนการแก่ Cao Cao แม้แต่แผนเดียว ก่อนจากไป เขาได้เอ่ยนาม Zhuge Liang",
  // masu
  "Ma Liang's gifted younger brother, beloved by Zhuge Liang for his brilliant talk. He lost Jieting by camping on the hilltop, and Zhuge Liang wept as he had him executed.": "น้องชายผู้มีพรสวรรค์ของ Ma Liang เป็นที่รักของ Zhuge Liang ด้วยวาทศิลป์อันเฉียบแหลม เขาเสียเกเต๋งเพราะตั้งค่ายบนยอดเขา และ Zhuge Liang หลั่งน้ำตาขณะสั่งประหารเขา",
  // maliang
  "Best of the five Ma brothers - 'of the Ma brothers, White Brows is finest'. Liu Bei's gentle envoy who won the Wuling tribes over, and Ma Su's elder brother.": "ผู้ยอดเยี่ยมที่สุดในห้าพี่น้องตระกูลม้า - 'ในพี่น้องตระกูลม้า คิ้วขาวเป็นเลิศ' ทูตผู้อ่อนโยนของ Liu Bei ที่ชนะใจชนเผ่าบุเหลง และเป็นพี่ชายของ Ma Su",
  // zhoucang
  "A dark-faced, curly-bearded mountain bandit who swore himself to Guan Yu, ran beside his horse carrying the Green Dragon Blade, and followed him even in death.": "โจรภูเขาหน้าดำเคราหยิกผู้สาบานตนรับใช้ Guan Yu วิ่งเคียงข้างม้าของเขาพร้อมแบกง้าวมังกรเขียว และติดตามเขาไปแม้ในความตาย",
  // guanping
  "Guan Yu's son, a steady young general who fought at his father's side from Xinye to Fancheng, and fell beside him after Maicheng.": "บุตรของ Guan Yu ขุนพลหนุ่มผู้มั่นคง ที่ร่วมรบเคียงข้างบิดาตั้งแต่ซินเอี๋ยจนถึงฮวนเซีย และล้มลงเคียงข้างบิดาหลังศึกเป๊กเสีย",
  // shamoke
  "The wild bear-skull king of the Wuxi tribes who marched with Liu Bei to Yiling and shot down Gan Ning himself. He laughs loudest when things explode.": "ราชาป่าเถื่อนสวมหัวกะโหลกหมีแห่งชนเผ่าอู๋ซี ผู้ร่วมเดินทัพกับ Liu Bei ไปยังอิเหลงและยิง Gan Ning ล้มลงด้วยมือตนเอง เขาหัวเราะดังที่สุดเมื่อมีอะไรระเบิด",
  // madai
  "Ma Chao's cousin from Xiliang, a calm and loyal Shu general - the man who answered Wei Yan's 'Who dares kill me?' with 'I dare!' and one stroke.": "ญาติของ Ma Chao จากซีเหลียง ขุนพลแห่งจ๊กผู้สุขุมและภักดี - ผู้ตอบคำท้าของ Wei Yan ที่ว่า 'ใครกล้าฆ่าข้า?' ด้วยคำว่า 'ข้ากล้า!' และการฟันเพียงครั้งเดียว",
  // yanyan
  "The old general of Ba who told Zhang Fei 'in Ba there are generals who lose their heads, but none who surrender'. Zhang Fei freed him, and he fought for Shu beside Huang Zhong.": "ขุนพลชราแห่งปาที่บอก Zhang Fei ว่า 'ที่ปามีขุนพลที่ยอมเสียหัว แต่ไม่มีผู้ใดยอมจำนน' Zhang Fei จึงปล่อยตัวเขา และเขาได้รบเพื่อจ๊กเคียงข้าง Huang Zhong",
  // caopi
  "Cao Cao's cold, clever heir, who made the last Han emperor step down and founded Wei. A fine poet and a finer swordsman - and he never forgets a rival.": "ทายาทผู้เย็นชาและฉลาดหลักแหลมของ Cao Cao ผู้บีบให้ฮ่องเต้ฮั่นองค์สุดท้ายสละราชสมบัติและสถาปนาวุย กวีฝีมือดีและนักดาบฝีมือดียิ่งกว่า - และไม่เคยลืมคู่แข่ง",
  // caozhi
  "Cao Cao's brilliant poet son, who saved his own life with a poem made in seven steps when his jealous brother Cao Pi commanded it.": "บุตรกวีอัจฉริยะของ Cao Cao ผู้รักษาชีวิตตนไว้ด้วยบทกวีที่แต่งเสร็จภายในเจ็ดก้าว เมื่อพี่ชายขี้อิจฉา Cao Pi บัญชาให้ทำ",
  // jiaxu
  "The quiet, cunning strategist whose advice set Chang'an ablaze, who beat Cao Cao twice at Wancheng, then served him - and outlived every rival.": "กุนซือผู้เงียบขรึมและเจ้าเล่ห์ ผู้ซึ่งคำแนะนำของเขาทำให้เตียงอันลุกเป็นไฟ ผู้ชนะ Cao Cao ถึงสองครั้งที่อ้วนเซีย แล้วมารับใช้เขา - และมีชีวิตยืนยาวกว่าคู่แข่งทุกคน",
  // pangde
  "The fearless Xiliang general who carried his own coffin into battle at Fancheng, shot Guan Yu with an arrow, and refused to kneel to the end.": "ขุนพลแห่งซีเหลียงผู้ไม่หวั่นเกรง ผู้แบกโลงศพของตนเองเข้าสู่สนามรบที่ฮวนเซีย ยิงธนูถูก Guan Yu และไม่ยอมคุกเข่าจนวาระสุดท้าย",
  // zumao
  "Sun Jian's loyal officer who saved his lord by wearing his red headscarf to draw the enemy away. A frost-cold blade that never wavers.": "นายทหารผู้ภักดีของ Sun Jian ผู้ช่วยชีวิตนายด้วยการสวมผ้าโพกศีรษะสีแดงของนายเพื่อล่อศัตรูไปทางอื่น ดุจคมดาบเยือกแข็งที่ไม่เคยหวั่นไหว",
};
export default DICT;
