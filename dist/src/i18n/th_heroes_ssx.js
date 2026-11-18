// Thai for SUN SHANGXIANG ซุนซ่างเซียง (heroes.js HEROES.sunshangxiang, C048, 2026-10-31): hero card, voice, camp chatter, costumes.
// Kit = her own (game/abilities_ssx.js): Flame Volley + Phoenix Lock-On, callouts, looks. Trait Hunter's Patience Thai = th_v10_archer.js.
// Keys = the exact English strings. ข้า / เจ้า (bold tomboy princess of Wu).
const DICT = {
  'Sun Shangxiang': 'ซุนซ่างเซียง',
  'Bow Princess of Wu': 'เจ้าหญิงธนูแห่งง่อ',
  'Lady Sun of Wu, the bold tomboy princess, sister of Sun Quan and wife of Liu Bei. She loves martial arts, keeps a hundred armed maids and never misses with her bow.':
    'ท่านหญิงซุนแห่งง่อ เจ้าหญิงผู้ห้าวหาญดั่งบุรุษ น้องสาวของซุนกวนและภรรยาของเล่าปี่ นางรักวิชาบู๊ มีสาวใช้ถืออาวุธนับร้อย และไม่เคยยิงธนูพลาดเป้า',
  // ---------------------------------------------------------------- costumes (data/skins.js SKINS.sunshangxiang)
  'Crimson Lamellar': 'เกราะเกล็ดสีชาด',
  'Phoenix Princess': 'เจ้าหญิงหงส์เพลิง',
  'Crimson lamellar armour with gold trim and a white fur collar, a long red cape, long chestnut twin tails with gold rings and a gold headband, a black-and-gold bow with red tassels (design c048_sunshangxiang #3).':
    'เกราะเกล็ดสีชาดขลิบทองกับปกขนสัตว์สีขาว ผ้าคลุมยาวสีแดง ผมยาวสีน้ำตาลเกาลัดมัดสองข้างประดับห่วงทองกับคาดผมทอง คันธนูดำทองประดับพู่แดง',
  'Red-and-white princess battle dress with gold shoulder guards and a red sash, a short red cape, a short brown bob with a red headband and a gold flower pin, a slim gold-and-red bow with a phoenix tip (design c048_sunshangxiang #4).':
    'ชุดรบเจ้าหญิงสีแดงขาวกับเกราะไหล่ทองและผ้าคาดเอวแดง ผ้าคลุมสั้นสีแดง ผมบ็อบสั้นสีน้ำตาลกับผ้าคาดหัวแดงและปิ่นดอกไม้ทอง คันธนูเรียวสีทองแดงปลายหัวหงส์',
  // ---------------------------------------------------------------- kit (game/abilities_ssx.js)
  'Ranged DPS / Burn': 'ยิงไกล / เผาไหม้',
  'One arrow (820 px): 14 dmg. While Flame Volley is on: 3 fire arrows in a fan that burn.':
    'ยิงธนู 1 ดอก (820 px) ดาเมจ 14 ระหว่างใช้ห่าธนูเพลิง จะยิงธนูไฟ 3 ดอกกระจายเป็นรูปพัด ติดไฟไหม้',
  'Flame Volley': 'ห่าธนูเพลิง',
  'For 10 s her normal attacks shoot 3 fire arrows in a fan (11 dmg each); every hit adds +1 BURN level (up to BURN Lv10).':
    'เป็นเวลา 10 วิ การโจมตีปกติจะยิงธนูไฟ 3 ดอกกระจายเป็นรูปพัด (ดอกละ 11 ดาเมจ) ทุกดอกที่โดนเพิ่มไฟไหม้ +1 เลเวล (สูงสุดไฟไหม้ Lv 10)',
  'Phoenix Lock-On': 'หงส์เพลิงล็อกเป้า',
  'Locks on to the foe nearest the aim (900 px) and charges her bow for 3 s (she cannot move or be interrupted), then fires 3 homing fire arrows at it: 60 dmg and BURN +3 levels each.':
    'ล็อกเป้าศัตรูที่ใกล้จุดเล็งที่สุด (900 px) แล้วชาร์จคันธนู 3 วิ (ขยับไม่ได้และไม่มีใครขัดได้) จากนั้นยิงธนูไฟติดตามเป้า 3 ดอก ดอกละ 60 ดาเมจ และไฟไหม้ +3 เลเวล',
  'FLAME VOLLEY!': 'ห่าธนูเพลิง!',
  'PHOENIX LOCK-ON!': 'หงส์เพลิงล็อกเป้า!',
  'LOCKED!': 'ล็อกเป้า!',
  'BURN +3': 'ไฟไหม้ +3',
  'Fire arrows - three at a time!': 'ธนูไฟ ทีละสามดอก!',
  'Locked on. You cannot run from me!': 'ล็อกเป้าแล้ว เจ้าหนีข้าไม่พ้นหรอก!',
  // looks (stats.skill.style / stats.ult.style)
  'Crimson Phoenix': 'หงส์ชาด',
  'Violet Wildfire': 'ไฟป่าสีม่วง',
  'Phoenix Feather': 'ขนหงส์เพลิง',
  'Azure Dragon': 'มังกรคราม',
  'Violet Comet': 'ดาวหางม่วง',
  // ---------------------------------------------------------------- voice + callouts
  'Just a scratch! My maids hit harder in practice.': 'แค่รอยถลอก! สาวใช้ของข้าซ้อมยังตีแรงกว่านี้',
  'Dark? Good. They cannot see my arrows coming.': 'มืดหรือ? ดีเลย พวกมันจะได้มองไม่เห็นลูกธนูของข้า',
  'Breathe... aim... I do not miss.': 'หายใจ... เล็ง... ข้าไม่เคยพลาด',
  'Up, banner! For Wu - and for my husband!': 'ธงจงโบกสะบัด! เพื่อง่อ และเพื่อสามีของข้า!',
  'The flag is ours! Did you see that shot?': 'ธงเป็นของเราแล้ว! เห็นลูกธนูนั้นไหม?',
  'They took our flag? I will shoot it back.': 'พวกมันชิงธงเราไปหรือ? ข้าจะยิงเอามันคืนมา',
  'Up! A princess of Wu does not leave anyone behind.': 'ลุกขึ้น! เจ้าหญิงแห่งง่อไม่ทิ้งใครไว้ข้างหลัง',
  'Brother... I missed...': 'ท่านพี่... ข้าพลาด...',
  'Bullseye!': 'เข้าเป้า!',
  'Sun Shangxiang of Wu. Try to keep up!': 'ซุนซ่างเซียงแห่งง่อ ตามข้าให้ทันล่ะ!',
  // ---------------------------------------------------------------- camp chatter
  'My brother Sun Quan says a princess should sew. I sewed a quiver.': 'ท่านพี่ซุนกวนว่าเจ้าหญิงควรเย็บปักถักร้อย ข้าก็เย็บซองธนูให้แล้วไง',
  'My maids carry swords. My husband was nervous on our wedding night.': 'สาวใช้ของข้าพกดาบกันทุกคน คืนวันแต่งงานสามีข้าถึงกับประหม่า',
  'One hundred arrows a day before breakfast. Then breakfast.': 'ยิงธนูร้อยดอกทุกเช้าก่อนอาหาร แล้วค่อยกินข้าว',
};
export default DICT;
