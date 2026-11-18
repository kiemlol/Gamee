// EXPLORE STORY "ลมสงบแห่งดินแดนซากุระ" (user 2026-10-30: "ระบบสำรวจ จะให้มีเนื้อเรื่องเป็นของตัวเองให้นายคิด ... สำรวจในแคว้นเราก่อน จะมี npc
// ให้พบเจอ 4 คน 2 คนแรกจะเป็นคนใน townsfolk ที่เดินมาหาในค่ายเราบ้าง และอีก 2 คนจะเข้าร่วมทีมเรา ... สำรวจเหมืองแล้วเจอพวก ผ้าเหลืองซอมบี้ ...
// สู้กับพวกนั้นไปกับ Snow Strategist 11 แล้วได้เค้ามาอยู่ด้วย และ ตรงน้ำตกให้มีเนื้อเรื่องเจอถ้ำในน้ำตกเข้าไปเจอพวกฝูงลิง ... ช่วยเหลือกันกับ
// Iron Wall Girl แล้วได้เธอมา"). Pure data. Progress: game/exp_story.js (profile.expStory); scenes play in scenes/ch1talk.js.
//   townsfolk  ลุงเกลือ หยานป๋อ (Salt Carrier) + หลวงจีนเหอสุ่ย (River Staff Monk): met in the story, then visit the camp
//   join       เสวี่ยหมิง (Snow Strategist 11): Zombie Mine story fight -> hero xueming;  เถี่ยผิง (Iron Wall Girl): Waterfall Cave -> tieping
// A beat: scene (plays when the beat is reached), goal (shown on the Explore page), objective {trip: loc} (a party back from there) |
// {dungeon: dg} (win that dungeon's STORY fight: Normal power, its first boss, the guest fighting with you), pre (scene before the
// story fight) | {trust: {dg, runs, item, n}} (clear that dungeon `runs` times after the beat starts + hand over n x item:
// game/exp_story.js expTrustTry) | {next: true} (the next beat is reached as soon as this beat's scene has played), guest (hero id fighting with you there), reward {townsfolk: id} | {hero: id} (given when the beat is reached).
// Scene paintings bg/exp/es_* (user 2026-10-30: "ภาพเรื่องราวใน สำรวจ ให้วาดใหม่ เอาสีสดใสเหมือนฉากของ story", assets/src/exp_story/bg).
export const EXP_CAST = {   // talk-scene art (npcs/exp_<id>_0 = the NPCTOWN idle) + names
  yanbo: { th: 'ลุงเกลือ หยานป๋อ', art: 'npcs/exp_yanbo_0' },
  heshui: { th: 'หลวงจีนเหอสุ่ย', art: 'npcs/exp_heshui_0' },
  xueming: { th: 'เสวี่ยหมิง', art: 'npcs/exp_xueming_0' },
  tieping: { th: 'เถี่ยผิง', art: 'npcs/exp_tieping_0' },
  huntress: { th: 'พรานหญิงหลิงอวี้', art: 'npcs/exp_huntress_0' },   // NPCTOWN women6_bf_01_jade_huntress (user pick 2026-10-30)
};
/** TOWNSFOLK QUESTS (user 2026-10-30: "ทำไม npc มาง่ายจัง ... ได้มาฐานแล้ว"): meeting a townsfolk in the story is not enough - they
 *  move into the camp (Town Bonds, gathering trips, perks) only after this quest (game/exp_story.js expTownsfolkTry):
 *    after  a story beat id that must be reached first     give  [[item, n]] handed over at the end
 *    trips  {loc, n} trips back from that place after meeting   wins  {foe, n} trip battles won against FOES[foe] after meeting */
export const TOWNSFOLK_QUESTS = {
  yanbo: { title: 'ซ่อมเกวียนเกลือ', trips: { loc: 'meadow', n: 3, th: 'คุ้มกันไปหมู่บ้านบ่อน้ำเก่า' }, give: [['cloth', 30], ['leather', 20]],
    done: 'เกวียนกลับมาวิ่งได้แล้ว! ฉันจะตั้งแผงขายเกลือที่ค่ายของพวกเจ้าเลย!' },
  heshui: { title: 'ศรัทธาของหลวงจีน', after: 'es_cave', afterTh: 'ปราบแม่ทัพซอมบี้ในเหมือง', give: [['herb', 20], ['honeycomb', 10]],
    done: 'อามิตาภพุทธ... คำสาปในเหมืองคลายแล้ว อาตมาจะพักที่ค่ายของโยม คอยรักษาคนเจ็บ' },
  huntress: { title: 'พรานแห่งป่า', after: 'ew_tiger', afterTh: 'ล้มราชาเสือแผลขาว', wins: { foe: 'exp_beasts', n: 5, th: 'ชนะสัตว์ป่าระหว่างสำรวจ' },
    done: 'ป่าสงบแล้ว ข้าจะไปอยู่กับพวกเจ้า ใครกล้าแตะค่ายนี้ ต้องผ่านธนูของข้าก่อน' },
};
export const EXP_STORY_TITLE = 'ลมสงบแห่งดินแดนซากุระ';
export const EXP_BEATS = [
  { id: 'es_start', chapter: 'ตอนที่ 1 · ออกสำรวจ', goal: 'ส่งทีมไปสำรวจหมู่บ้านบ่อน้ำเก่า', objective: { trip: 'meadow' }, marker: 'meadow',
    scene: { bg: 'bg/exp/es_camp', left: ['you'], right: ['ironbloom'], lines: [
      ['ironbloom', 'ศึกผ้าเหลืองจบไปแล้วก็จริง แต่ดินแดนซากุระของเรายังไม่สงบเท่าไรนัก'],
      ['ironbloom', 'ชาวบ้านลือกันว่ามีของแปลกๆ ออกมาเพ่นพ่านตอนกลางคืน ทั้งในเหมืองแล้วก็แถวน้ำตก'],
      ['you', 'งั้นเราออกไปดูให้รู้แน่ดีกว่า'],
      ['ironbloom', 'ดีเลย! เริ่มจากหมู่บ้านบ่อน้ำเก่าก่อน คนที่นั่นรู้ข่าวรอบแคว้นมากที่สุด'],
    ] } },
  { id: 'es_yanbo', chapter: 'ตอนที่ 2 · ลุงเกลือ', goal: 'ส่งทีมไปสำรวจหมู่บ้านไร่นา', objective: { trip: 'wreck' }, marker: 'wreck', reward: { townsfolk: 'yanbo' },
    scene: { bg: 'bg/exp/es_well', left: ['you'], right: ['yanbo'], lines: [
      ['yanbo', 'โอ้ นักผจญภัยจากปราสาทซากุระนี่! มาซื้อเกลือหรือมาฟังข่าวล่ะ ฮ่าๆ'],
      ['yanbo', 'ช่วงนี้ข่าวไม่ดีเลย คนงานเหมืองทางตะวันออกหายไปหลายคน ไม่มีใครกลับมาสักคน'],
      ['you', 'หายไปเฉยๆ เลยเหรอ?'],
      ['yanbo', 'บางคนบอกว่าได้ยินเสียงฝีเท้าลากๆ ในเหมืองตอนกลางคืน... ฉันไม่อยากคิดเลยว่าเป็นอะไร'],
      ['yanbo', 'แล้วอีกเรื่อง เจ้าลิงพวกนั้นขโมยเกลือฉันไปเกือบหมดเกวียน! ถ้าอยากรู้มากกว่านี้ ไปถามหลวงจีนที่หมู่บ้านไร่นาสิ'],
      ['yanbo', 'ว่างๆ ฉันจะแวะไปขายของที่ค่ายของพวกเจ้าบ้างนะ!'],
    ] } },
  { id: 'es_heshui', chapter: 'ตอนที่ 3 · หลวงจีนริมน้ำ', goal: 'บุกเหมืองซอมบี้ (ด่านเนื้อเรื่อง)', objective: { dungeon: 'zombie' }, marker: 'quarry', reward: { townsfolk: 'heshui' }, guest: 'xueming',
    scene: { bg: 'bg/exp/es_farm', left: ['you'], right: ['heshui'], lines: [
      ['heshui', 'อามิตาภพุทธ... โยมมาถูกที่แล้ว อาตมาเดินตามสายน้ำมาหลายวัน เห็นสิ่งที่ไม่ควรเห็น'],
      ['heshui', 'ในเหมืองทางตะวันออก ผ้าเหลืองที่ตายไปแล้วกลับลุกขึ้นมาเดินได้อีก ขุดแร่ไม่หยุดเหมือนถูกสาป'],
      ['you', 'ซอมบี้ผ้าเหลือง...!'],
      ['heshui', 'และหลังน้ำตกทางตะวันตกยังมีถ้ำลับ ฝูงลิงขโมยของชาวบ้านไปเก็บไว้ในนั้นทั้งหมด'],
      ['heshui', 'ไปที่เหมืองก่อนเถิดโยม เรื่องนั้นอันตรายกว่า ส่วนอาตมาจะแวะไปที่ค่ายของโยมเป็นครั้งคราว'],
    ] },
    pre: { bg: 'bg/exp/es_mine', left: ['you'], right: ['xueming'], lines: [
      ['xueming', 'หยุดก่อน! ข้างหน้าไม่ใช่ที่ที่จะเดินเข้าไปเล่นๆ'],
      ['xueming', 'ข้าชื่อเสวี่ยหมิง ตามรอยพวกผ้าเหลืองที่หลงเหลือมาจนถึงที่นี่ คำสาปของพวกมันยังไม่จบ'],
      ['you', 'งั้นมาด้วยกันเลย ทีมเรามีที่ว่างพอ'],
      ['xueming', 'ฮึ... ดีเหมือนกัน กลยุทธ์ของข้ากับกำลังของพวกเจ้า น่าจะพอปราบแม่ทัพผีในนั้นได้'],
    ] } },
  // user 2026-11-03 "เปิดเลย เควสยังอยู่": the cave fight opens right after the zombie fight; Xue Ming still joins only after her trust quest
  { id: 'es_cave', chapter: 'ตอนที่ 3 · ถ้ำหลังน้ำตก', goal: 'บุกถ้ำน้ำตก (ด่านเนื้อเรื่อง)', objective: { dungeon: 'monkey' }, marker: 'ruins', guest: 'tieping',
    scene: { bg: 'bg/exp/es_mine', left: ['you'], right: ['xueming'], lines: [
      ['xueming', 'แม่ทัพซอมบี้ล้มลงแล้ว... แต่อย่าเพิ่งดีใจ ไฟผีในเหมืองยังไม่ดับหมด'],
      ['xueming', 'เมื่อเช้ามีคนบุกเข้าถ้ำหลังน้ำตกไปคนเดียว ถ้าปล่อยไว้คงไม่รอดจากฝูงลิงแน่'],
      ['you', 'งั้นรีบไปช่วยกันก่อน!'],
      ['xueming', 'ไปเถอะ ถ้ำอยู่ทางตะวันตกของแผนที่ เรื่องเหมืองนี้ค่อยกลับมาคุยกัน'],
    ] },
    pre: { bg: 'bg/exp/es_falls', left: ['you'], right: ['tieping'], lines: [
      ['tieping', 'ออกไปนะเจ้าลิงพวกนี้! ของของชาวบ้านต้องคืนมาทุกชิ้น!'],
      ['you', 'เดี๋ยวก่อน! เธอบุกเข้ามาคนเดียวเหรอ?'],
      ['tieping', 'ฉันชื่อเถี่ยผิง จากหมู่บ้านบ่อน้ำเก่า โล่นี้ไม่เคยถอยให้ใคร แต่... ลิงมันเยอะจริงๆ นั่นแหละ'],
      ['you', 'งั้นสู้ไปด้วยกัน เธอยืนหน้า เราจะคอยช่วย!'],
    ] } },
  { id: 'es_xueming_trust', chapter: 'ตอนที่ 3 · ความไว้ใจของเสวี่ยหมิง', goal: 'ความไว้ใจของเสวี่ยหมิง', marker: 'quarry',
    objective: { trust: { dg: 'zombie', runs: 5, item: 'ex_ghostfire', n: 5 } },   // user 2026-10-30 "ได้มาง่ายไป ควรจะทำเควสได้ยากกว่านี้"
    scene: { bg: 'bg/exp/es_mine', left: ['you'], right: ['xueming'], lines: [
      ['xueming', 'แม่ทัพซอมบี้ก็ล้มแล้ว ถ้ำน้ำตกก็ผ่านแล้ว แต่ข้ายังไม่รู้ว่าพวกเจ้าแค่โชคดี หรือเก่งจริง'],
      ['you', 'แล้วต้องทำยังไงเจ้าถึงจะเชื่อ?'],
      ['xueming', 'เหมืองนี้ยังมีซอมบี้อีกเต็มไปหมด ลงไปกวาดล้างให้ได้ 5 รอบ'],
      ['xueming', 'แล้วเอาแก่นไฟผี 5 ก้อนมาให้ข้า ข้าจะใช้มันผนึกไฟผีไม่ให้ลุกขึ้นมาอีก'],
      ['xueming', 'ทำได้เมื่อไหร่ ค่อยมาคุยเรื่องเข้าทัพกัน'],
    ] } },
  { id: 'es_xueming', chapter: 'ตอนที่ 4 · กุนซือหิมะ', goal: 'เสวี่ยหมิงเข้าทัพแล้ว', objective: { next: true }, marker: null, reward: { hero: 'xueming' },
    scene: { bg: 'bg/exp/es_mine', left: ['you'], right: ['xueming'], lines: [
      ['xueming', 'แก่นไฟผีครบแล้ว ข้าผนึกไฟในเหมืองได้ แต่พวกมันอาจกลับมาอีก'],
      ['xueming', 'ข้าตัดสินใจแล้ว ข้าจะอยู่กับกองทัพของเจ้า ศัตรูแบบนี้ต้องใช้ทั้งสมองและกำลัง'],
      ['you', 'ยินดีต้อนรับ เสวี่ยหมิง!'],
      ['xueming', 'ต่อไปกลับไปดูเถี่ยผิงที่ถ้ำน้ำตกกันเถอะ ของชาวบ้านยังได้คืนไม่ครบ'],
    ] } },
  { id: 'es_tieping_trust', chapter: 'ตอนที่ 4 · ความไว้ใจของเถี่ยผิง', goal: 'ความไว้ใจของเถี่ยผิง', marker: 'ruins',
    objective: { trust: { dg: 'monkey', runs: 5, item: 'ex_golden_hair', n: 5 } },
    scene: { bg: 'bg/exp/es_falls', left: ['you'], right: ['tieping'], lines: [
      ['tieping', 'ขอบคุณที่มาช่วยนะ... แต่ฉันจะไม่ไปไหนจนกว่าของชาวบ้านจะได้คืนครบ'],
      ['tieping', 'ลิงในถ้ำยังมีอีกเยอะ ช่วยฉันกวาดถ้ำให้ได้ 5 รอบ'],
      ['tieping', 'แล้วเอาเส้นผมทองราชาวานร 5 เส้นมาให้ด้วย ชาวบ้านจะได้รู้ว่าพวกมันไม่กล้ากลับมาแล้ว'],
      ['you', 'ตกลง เราจะไปพร้อมกัน!'],
    ] } },
  { id: 'es_tieping', chapter: 'ตอนที่ 5 · กำแพงเหล็ก', goal: 'บทที่ 1 จบ · แวะหมู่บ้านบ่อน้ำเก่าฟังข่าวใหม่', objective: { trip: 'meadow' }, marker: 'meadow', next2: true, reward: { hero: 'tieping' },
    scene: { bg: 'bg/exp/es_falls', left: ['you', 'xueming'], right: ['tieping', 'yanbo'], lines: [
      ['tieping', 'ราชาวานรแพ้แล้ว! ของที่มันขโมยไปอยู่ครบเลย'],
      ['yanbo', 'เกลือของฉัน!! ฮ่าๆ ขอบใจมาก ต่อจากนี้ซื้อเกลือที่ฉันลดให้ครึ่งราคาเลย!'],
      ['tieping', 'ฉันอยากเก่งกว่านี้ อยากปกป้องคนให้ได้มากกว่านี้... ให้ฉันไปกับกองทัพของเธอได้ไหม?'],
      ['you', 'แน่นอน! ยินดีต้อนรับ เถี่ยผิง'],
      ['xueming', 'ดินแดนซากุระสงบลงแล้ว แต่ซอมบี้กับลิงยังจะกลับมาเรื่อยๆ ลงไปเก็บวัตถุดิบตีเกราะได้ทุกเมื่อ'],
    ] } },
  // ---- CHAPTER 2 'ป่าคำราม' (user 2026-10-30: "ทำเนื้อเรื่องเพิ่มใน สำรวจ ให้เจอพวกนี้สู้ในโหมตนี้บ้าง ของเก่งๆหน่อย"): the wild
  // beasts (data/enemies_wild.js) turn wild; the Jade Huntress Ling Yu guides the hunt. {hunt: {loc, foe}} = send a party to loc:
  // half way the trip pauses at the pack leader (FOES[foe], game/explore_battle.js) and the SENT party fights it.
  { id: 'ew_yanbo', chapter: 'บทที่ 2 ตอนที่ 1 · ป่าคำราม', goal: 'ส่งทีมไปสำรวจป่าโอ๊ก', objective: { trip: 'thicket' }, marker: 'thicket',
    scene: { bg: 'bg/exp/es_well', left: ['you'], right: ['yanbo'], lines: [
      ['yanbo', 'แย่แล้วๆ! เกวียนเกลือของฉันโดนพวกสัตว์ป่าในป่าโอ๊กพลิกคว่ำ!'],
      ['yanbo', 'หมูป่า หมาป่า ทั้งเสือ ออกมาเดินกันกลางวันแสกๆ ไม่เคยเป็นแบบนี้มาก่อน'],
      ['you', 'สัตว์ป่าดุผิดปกติ... ต้องมีอะไรเกิดขึ้นในป่าแน่'],
      ['yanbo', 'ระวังตัวด้วยนะ ส่งคนที่เก่งๆ ไปล่ะ ไปได้แค่สามคนก็ต้องเลือกให้ดี!'],
    ] } },
  { id: 'ew_huntress', chapter: 'บทที่ 2 ตอนที่ 2 · พรานหญิงหยก', goal: 'ล่าหมาป่าจ่าฝูงที่ป่าริมแม่น้ำ', objective: { hunt: { loc: 'frostvein', foe: 'hunt_wolf' } }, marker: 'frostvein', reward: { townsfolk: 'huntress' },
    scene: { bg: 'bg/exp/es_forest', left: ['you'], right: ['huntress'], lines: [
      ['huntress', 'หยุด! อย่าเหยียบตรงนั้น นั่นกับดักของข้า'],
      ['huntress', 'ข้าชื่อหลิงอวี้ พรานแห่งป่านี้ ข้าตามรอยพวกจ่าฝูงมาหลายวันแล้ว'],
      ['huntress', 'หัวหน้าฝูงพวกนี้แก่และฉลาด พวกมันตื่นขึ้นมาพร้อมกัน แล้วพาฝูงลงมาไล่ชาวบ้าน'],
      ['you', 'งั้นเราช่วยกันล่า ตัวไหนก่อนดี?'],
      ['huntress', 'หมาป่าจ่าฝูงที่ป่าริมแม่น้ำ ถ้าล้มมันได้ ฝูงหมาป่าจะแตกกระจาย'],
    ] } },
  { id: 'ew_wolf', chapter: 'บทที่ 2 ตอนที่ 3 · เขี้ยวเหล็ก', goal: 'ล่าพญาหมูป่าเขี้ยวเหล็กที่ป่าโอ๊ก', objective: { hunt: { loc: 'thicket', foe: 'hunt_boar' } }, marker: 'thicket',
    scene: { bg: 'bg/exp/es_river', left: ['you'], right: ['huntress'], lines: [
      ['huntress', 'จ่าฝูงหมาป่าล้มแล้ว! ฝีมือไม่เลวเลยนะ'],
      ['huntress', 'ตัวต่อไปคือพญาหมูป่าเขี้ยวเหล็ก มันพุ่งชนเกวียนจนพังมาแล้วหลายคัน'],
      ['huntress', 'ระวังตอนมันก้มหัวตะกุยดิน นั่นแปลว่ามันจะพุ่งเข้ามา'],
    ] } },
  { id: 'ew_boar', chapter: 'บทที่ 2 ตอนที่ 4 · ราชาแห่งขุนเขา', goal: 'ล่าราชาเสือแผลขาวที่ศาลประตูภูเขา', objective: { hunt: { loc: 'frostpeak', foe: 'hunt_tiger' } }, marker: 'frostpeak',
    scene: { bg: 'bg/exp/es_forest', left: ['you'], right: ['huntress', 'yanbo'], lines: [
      ['yanbo', 'ทางเกวียนปลอดภัยแล้ว! ขอบใจพวกเจ้ามาก'],
      ['huntress', 'ยังไม่จบ... ตัวที่ปลุกพวกมันทั้งหมดคือราชาเสือแผลขาว มันอยู่บนศาลประตูภูเขา'],
      ['huntress', 'มันฆ่าพ่อข้าเมื่อสิบปีก่อน แผลขาวที่ตามันคือรอยธนูของพ่อ'],
      ['you', 'งั้นเราไปด้วยกัน ปิดเรื่องนี้ให้จบ'],
    ] } },
  { id: 'ew_tiger', chapter: 'บทที่ 2 ตอนที่ 5 · ป่าสงบ', goal: 'บทที่ 2 จบ · แวะหมู่บ้านไร่นาฟังข่าวจากหลวงจีน', objective: { trip: 'wreck' }, marker: 'wreck',
    scene: { bg: 'bg/exp/es_shrine', left: ['you'], right: ['huntress'], lines: [
      ['huntress', 'ราชาเสือล้มแล้ว... ป่ากลับมาเงียบสงบเสียที'],
      ['huntress', 'ขอบคุณที่ช่วยข้าล้างแค้นให้พ่อ ต่อจากนี้ข้าจะแวะไปที่ค่ายของพวกเจ้าบ่อยๆ'],
      ['huntress', 'หมีหัวหน้าภูเขากับเสือดำเงายังซ่อนอยู่ลึกในป่า ถ้าส่งทีมไปไกลๆ อาจได้เจอ ระวังตัวด้วย'],
    ] } },
  // ---- CHAPTER 3 'เงาดำในป่า' (user 2026-10-30: the bandit chief bb_chief as a story boss): black-clad bandits rob the roads; their chief
  // hides in the old Turban stockade (lair). Same {hunt} as chapter 2: the SENT party meets him half way.
  { id: 'eb_heshui', chapter: 'บทที่ 3 ตอนที่ 1 · เงาดำในป่า', goal: 'ปราบหัวหน้าโจรที่ค่ายผ้าเหลืองร้าง', objective: { hunt: { loc: 'lair', foe: 'hunt_bandit' } }, marker: 'lair',
    scene: { bg: 'bg/exp/es_farm', left: ['you'], right: ['heshui', 'yanbo'], lines: [
      ['heshui', 'อามิตาภพุทธ... โยม ช่วงนี้มีโจรชุดดำปิดหน้าดักปล้นคนเดินทาง'],
      ['yanbo', 'ใช่! เกลือของฉันโดนอีกแล้ว คราวนี้ไม่ใช่ลิง เป็นคนชุดดำ เห็นแค่ลูกตา!'],
      ['heshui', 'พวกมันมาครั้งละสองสามคน แต่หัวหน้าของมันถือง้าว ซ่อนตัวอยู่ในค่ายผ้าเหลืองร้าง'],
      ['you', 'งั้นเราจะส่งทีมไปจัดการถึงรังของมัน'],
      ['heshui', 'ระวังตัวด้วย หัวหน้าโจรผิวปากเรียกลูกน้องมาช่วยได้'],
    ] } },
  { id: 'eb_end', chapter: 'บทที่ 3 ตอนที่ 2 · ทางปลอดภัย', goal: 'บทที่ 3 จบแล้ว · ยังเจอโจรเศษเดนตามทางได้', objective: null, marker: null,
    scene: { bg: 'bg/exp/es_well', left: ['you'], right: ['yanbo', 'heshui'], lines: [
      ['yanbo', 'หัวหน้าโจรล้มแล้ว! ถนนกลับมาปลอดภัย ฉันขายเกลือได้อีกแล้ว!'],
      ['heshui', 'แต่ลูกน้องที่หนีไปยังซุ่มอยู่ตามทาง ส่งทีมไปไหนก็ระวังด้วย'],
      ['yanbo', 'ถ้าเจอผ้าคลุมหรือแหวนของพวกมัน เก็บไว้ใช้เถอะ ของดีทีเดียว!'],
    ] } },
];
